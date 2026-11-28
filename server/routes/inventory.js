import crypto from 'node:crypto'
import { Router } from 'express'
import { requireAuth, requireCsrf, requireRole } from '../auth/middleware.js'
import { AppError } from '../errors.js'
import { measurementFamilyForBaseUnit, normalizeInventoryItemInput, normalizeMovementInput } from '../services/inventoryItems.js'
import { allocateConsumption, stockFor } from '../services/inventoryService.js'
import { expireInventoryLots } from '../services/expirationService.js'

function itemQuery() {
  return `SELECT id, name, type, base_unit AS baseUnit, minimum_stock AS minimumStock,
    expiration_tracking AS expirationTracking, high_value AS highValue, quantity_precision AS quantityPrecision,
    count_label_singular AS countLabelSingular, count_label_plural AS countLabelPlural,
    purchase_presentation_name AS purchasePresentationName, purchase_presentation_quantity AS purchasePresentationQuantity
    FROM inventory_items`
}

function serializeItem(database, item) {
  const normalized = { ...item, expirationTracking: Boolean(item.expirationTracking), highValue: Boolean(item.highValue), measurementFamily: measurementFamilyForBaseUnit(item.baseUnit), currentStock: stockFor(database, item) }
  normalized.lots = database.prepare(`SELECT id, expiration_date AS expirationDate, remaining_quantity AS remainingQuantity, received_at AS receivedAt
    FROM inventory_lots WHERE item_id = ? AND remaining_quantity > 0 ORDER BY CASE WHEN expiration_date IS NULL THEN 1 ELSE 0 END, CASE WHEN expiration_date IS NULL THEN received_at ELSE expiration_date END, received_at`).all(item.id)
  normalized.nearestExpiration = normalized.lots.find((lot) => lot.expirationDate)?.expirationDate || null
  normalized.purchasePresentation = item.purchasePresentationName ? { name: item.purchasePresentationName, quantity: item.purchasePresentationQuantity } : null
  delete normalized.purchasePresentationName
  delete normalized.purchasePresentationQuantity
  return normalized
}

function normalizeExpirationDate(value) {
  if (value === null || value === undefined || value === '') return null
  const date = String(value).trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AppError(400, 'La fecha de caducidad debe tener formato AAAA-MM-DD.', 'INVALID_EXPIRATION_DATE')
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new AppError(400, 'La fecha de caducidad no es válida.', 'INVALID_EXPIRATION_DATE')
  return date
}

function runTransaction(database, callback) {
  database.exec('BEGIN IMMEDIATE')
  try { const result = callback(); database.exec('COMMIT'); return result } catch (error) { database.exec('ROLLBACK'); throw error }
}

function insertInitialMovement(database, itemId, normalized, input, userId, timestamp) {
  if (normalized.initialStock <= 0) return
  if (input.highValue && !input.confirmedHighValue) throw new AppError(409, 'Confirma explícitamente el movimiento de un artículo de alto valor.', 'HIGH_VALUE_CONFIRMATION_REQUIRED')
  const lotId = input.expirationDate ? crypto.randomUUID() : null
  if (lotId) database.prepare('INSERT INTO inventory_lots (id, item_id, quantity, remaining_quantity, expiration_date, received_at) VALUES (?, ?, ?, ?, ?, ?)').run(lotId, itemId, normalized.initialStock, normalized.initialStock, input.expirationDate, timestamp)
  database.prepare(`INSERT INTO inventory_movements (id, item_id, lot_id, type, quantity, unit, reason, created_by, created_at,
    purchase_presentation_name, purchase_presentation_quantity, purchase_presentation_units) VALUES (?, ?, ?, 'entrada', ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(crypto.randomUUID(), itemId, lotId, normalized.initialStock, normalized.baseUnit, 'Inventario inicial', userId, timestamp, null, null, null)
}

export function createInventoryRouter(database) {
  const router = Router()
  // La consulta devuelve la unidad base y el stock calculado desde los movimientos reales.
  router.get('/', requireAuth, (_request, response, next) => { try { expireInventoryLots(database); const items = database.prepare(`${itemQuery()} ORDER BY updated_at DESC`).all().map((item) => serializeItem(database, item)); response.json({ items }) } catch (error) { next(error) } })
  router.get('/movements', requireAuth, (_request, response) => response.json({ movements: database.prepare(`SELECT inventory_movements.id, inventory_movements.item_id AS itemId, inventory_movements.type, inventory_movements.quantity, inventory_movements.unit, inventory_movements.reason, inventory_movements.order_id AS orderId, inventory_movements.created_at AS createdAt,
    purchase_presentation_name AS purchasePresentationName, purchase_presentation_quantity AS purchasePresentationQuantity,
    purchase_presentation_units AS purchasePresentationUnits, inventory_lots.expiration_date AS expirationDate
    FROM inventory_movements LEFT JOIN inventory_lots ON inventory_lots.id = inventory_movements.lot_id ORDER BY inventory_movements.created_at DESC LIMIT 100`).all() }))
  router.post('/items', requireRole('administrador'), requireCsrf, (request, response, next) => {
    // El alta y su movimiento inicial se mantienen en una transacción única.
    try {
      const input = request.body || {}
      input.expirationDate = normalizeExpirationDate(input.expirationDate)
      const normalized = normalizeInventoryItemInput(input)
      if (input.expirationDate && normalized.initialStock <= 0) throw new AppError(400, 'La fecha de caducidad sólo aplica cuando el stock inicial es mayor que cero.', 'EXPIRATION_REQUIRES_STOCK')
      if (database.prepare('SELECT id FROM inventory_items WHERE name = ? COLLATE NOCASE').get(normalized.name)) throw new AppError(409, 'Ya existe un artículo con ese nombre.', 'DUPLICATE_INVENTORY_ITEM')
      const timestamp = new Date().toISOString()
      const item = runTransaction(database, () => {
        const id = crypto.randomUUID()
        database.prepare(`INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, expiration_tracking, high_value, quantity_precision,
          count_label_singular, count_label_plural, purchase_presentation_name, purchase_presentation_quantity, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(id, normalized.name, normalized.type, normalized.baseUnit, normalized.minimumStock, normalized.expirationTracking ? 1 : 0, normalized.highValue ? 1 : 0, normalized.quantityPrecision, normalized.countLabelSingular, normalized.countLabelPlural, normalized.purchasePresentation?.name || null, normalized.purchasePresentation?.quantity || null, timestamp, timestamp)
        insertInitialMovement(database, id, normalized, input, request.session.user.id, timestamp)
        return database.prepare(`${itemQuery()} WHERE id = ?`).get(id)
      })
      response.status(201).json({ item: serializeItem(database, item) })
    } catch (error) { next(error) }
  })
  router.put('/items/:id', requireRole('administrador'), requireCsrf, (request, response, next) => {
    try {
      const existing = database.prepare(`${itemQuery()} WHERE id = ?`).get(request.params.id)
      if (!existing) throw new AppError(404, 'No se encontró el artículo.', 'NOT_FOUND')
      const normalized = normalizeInventoryItemInput({ ...request.body, measurementFamily: request.body?.measurementFamily || measurementFamilyForBaseUnit(existing.baseUnit), initialStock: 0 })
      const expirationTracking = request.body?.expirationTracking === undefined ? Boolean(existing.expirationTracking) : normalized.expirationTracking
      if (normalized.name !== existing.name && database.prepare('SELECT id FROM inventory_items WHERE name = ? COLLATE NOCASE AND id <> ?').get(normalized.name, existing.id)) throw new AppError(409, 'Ya existe un artículo con ese nombre.', 'DUPLICATE_INVENTORY_ITEM')
      if (normalized.baseUnit !== existing.baseUnit) {
        const referenced = database.prepare('SELECT (SELECT COUNT(*) FROM inventory_movements WHERE item_id = ?) + (SELECT COUNT(*) FROM recipe_ingredients WHERE item_id = ?) AS count').get(existing.id, existing.id).count
        if (referenced) throw new AppError(409, 'La familia de medición no puede cambiarse porque el artículo tiene historial.', 'INVENTORY_FAMILY_LOCKED')
      }
      database.prepare(`UPDATE inventory_items SET name = ?, type = ?, base_unit = ?, minimum_stock = ?, expiration_tracking = ?, high_value = ?, quantity_precision = ?,
        count_label_singular = ?, count_label_plural = ?, purchase_presentation_name = ?, purchase_presentation_quantity = ?, updated_at = ? WHERE id = ?`)
        .run(normalized.name, normalized.type, normalized.baseUnit, normalized.minimumStock, expirationTracking ? 1 : 0, normalized.highValue ? 1 : 0, normalized.quantityPrecision, normalized.countLabelSingular, normalized.countLabelPlural, normalized.purchasePresentation?.name || null, normalized.purchasePresentation?.quantity || null, new Date().toISOString(), existing.id)
      response.json({ item: serializeItem(database, database.prepare(`${itemQuery()} WHERE id = ?`).get(existing.id)) })
    } catch (error) { next(error) }
  })
  router.post('/movements', requireRole('administrador'), requireCsrf, (request, response, next) => {
    // Los movimientos conservan cantidades normalizadas y, si aplica, la trazabilidad del lote.
    try {
      expireInventoryLots(database)
      const { itemId, reason = '', confirmedHighValue = false } = request.body || {}
      const expirationDate = normalizeExpirationDate(request.body?.expirationDate)
      const rawItem = database.prepare('SELECT * FROM inventory_items WHERE id = ?').get(itemId)
      if (!rawItem) throw new AppError(400, 'El artículo no existe.', 'VALIDATION_ERROR')
      const item = { ...rawItem, baseUnit: rawItem.base_unit, quantityPrecision: rawItem.quantity_precision, purchasePresentation: rawItem.purchase_presentation_name ? { name: rawItem.purchase_presentation_name, quantity: rawItem.purchase_presentation_quantity } : null }
      const normalized = normalizeMovementInput(item, request.body)
      if (rawItem.high_value && !confirmedHighValue) throw new AppError(409, 'Confirma explícitamente el movimiento de un artículo de alto valor.', 'HIGH_VALUE_CONFIRMATION_REQUIRED')
      if (request.body.type === 'salida') {
        const movement = allocateConsumption(database, item, normalized.quantity, { reason: String(reason).trim() || 'Salida manual', createdBy: request.session.user.id })
        response.status(201).json(movement)
        return
      }
      const movementId = crypto.randomUUID(); const timestamp = new Date().toISOString(); const lotId = request.body.type === 'entrada' && expirationDate ? crypto.randomUUID() : null
      if (lotId) database.prepare('INSERT INTO inventory_lots (id, item_id, quantity, remaining_quantity, expiration_date, received_at) VALUES (?, ?, ?, ?, ?, ?)').run(lotId, itemId, normalized.quantity, normalized.quantity, expirationDate, timestamp)
      database.prepare(`INSERT INTO inventory_movements (id, item_id, lot_id, type, quantity, unit, reason, created_by, created_at,
        purchase_presentation_name, purchase_presentation_quantity, purchase_presentation_units) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(movementId, itemId, lotId, request.body.type, normalized.quantity, normalized.unit, String(reason).trim() || (request.body.type === 'entrada' ? 'Entrada manual' : 'Salida manual'), request.session.user.id, timestamp, normalized.purchasePresentationName || null, normalized.purchasePresentationQuantity || null, normalized.purchasePresentationUnits || null)
      response.status(201).json({ movementId })
    } catch (error) { next(error) }
  })
  return router
}
