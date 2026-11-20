import crypto from 'node:crypto'
import { Router } from 'express'
import { requireAuth, requireCsrf, requireRole } from '../auth/middleware.js'
import { AppError } from '../errors.js'
import { convertUnit, validateQuantity } from '../services/units.js'

function stockFor(database, item) {
  const movements = database.prepare('SELECT quantity, unit, type FROM inventory_movements WHERE item_id = ?').all(item.id)
  return movements.reduce((stock, movement) => { const quantity = convertUnit(movement.quantity, movement.unit, item.base_unit); return stock + (movement.type === 'entrada' ? quantity : -quantity) }, 0)
}

export function createInventoryRouter(database) {
  const router = Router()
  router.get('/', requireAuth, (_request, response) => { const items = database.prepare('SELECT id, name, type, base_unit AS baseUnit, minimum_stock AS minimumStock, expiration_tracking AS expirationTracking, high_value AS highValue, quantity_precision AS quantityPrecision FROM inventory_items ORDER BY updated_at DESC').all().map((item) => ({ ...item, expirationTracking: Boolean(item.expirationTracking), highValue: Boolean(item.highValue), currentStock: stockFor(database, item) })); response.json({ items }) })
  router.get('/movements', requireAuth, (_request, response) => response.json({ movements: database.prepare('SELECT id, item_id AS itemId, type, quantity, unit, reason, order_id AS orderId, created_at AS createdAt FROM inventory_movements ORDER BY created_at DESC LIMIT 100').all() }))
  router.post('/movements', requireRole('administrador'), requireCsrf, (request, response, next) => { try { const { itemId, type, quantity, unit, reason = '', expirationDate = null, confirmedHighValue = false } = request.body || {}; const item = database.prepare('SELECT * FROM inventory_items WHERE id = ?').get(itemId); if (!item || !['entrada', 'salida'].includes(type) || !unit || !validateQuantity(quantity, item.base_unit, item.quantity_precision) || !requireUnit(item, unit)) throw new AppError(400, 'Artículo, cantidad y unidad válidos son obligatorios.', 'VALIDATION_ERROR'); if (item.high_value && !confirmedHighValue) throw new AppError(409, 'Confirma explícitamente el movimiento de un artículo de alto valor.', 'HIGH_VALUE_CONFIRMATION_REQUIRED'); if (type === 'entrada' && item.expiration_tracking && !expirationDate) throw new AppError(400, 'Este artículo requiere fecha de caducidad.', 'EXPIRATION_REQUIRED'); const movementId = crypto.randomUUID(); database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(movementId, itemId, type, quantity, unit, reason.trim() || 'Movimiento manual', request.session.user.id, new Date().toISOString()); response.status(201).json({ movementId }) } catch (error) { next(error) } })
  return router
}

function requireUnit(item, unit) { try { convertUnit(1, unit, item.base_unit); return true } catch { return false } }
