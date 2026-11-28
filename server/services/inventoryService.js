import crypto from 'node:crypto'
import { AppError } from '../errors.js'
import { convertUnit } from './units.js'

function assertBaseUnit(item) {
  if (!item?.id || !item.baseUnit) throw new AppError(409, `El artículo ${item?.name || item?.id || 'desconocido'} no tiene unidad base válida.`, 'INVENTORY_UNIT_METADATA_INVALID')
}

function toBase(database, item, row) {
  // Los movimientos históricos se convierten a la unidad base real del artículo.
  try { return convertUnit(row.quantity, row.unit, item.baseUnit) } catch (error) { throw new AppError(409, `El movimiento de ${item.name || item.id} tiene unidades inválidas: ${error.message}`, 'INVENTORY_UNIT_INVALID') }
}

export function stockFor(database, item) {
  // El stock se calcula sumando entradas y restando salidas ya normalizadas.
  assertBaseUnit(item)
  return database.prepare('SELECT quantity, unit, type FROM inventory_movements WHERE item_id = ?').all(item.id).reduce((stock, movement) => {
    const quantity = toBase(database, item, movement)
    return stock + (movement.type === 'entrada' ? quantity : -quantity)
  }, 0)
}

export function lotBalances(database, itemId, referenceDate = null) {
  // Los lotes se ordenan por FEFO: primero caducidad y después fecha de recepción.
  const cutoff = referenceDate || new Date().toISOString().slice(0, 10)
  return database.prepare(`SELECT id, item_id AS itemId, remaining_quantity AS remainingQuantity, expiration_date AS expirationDate, received_at AS receivedAt
    FROM inventory_lots WHERE item_id = ? AND remaining_quantity > 0 ORDER BY
    CASE WHEN expiration_date IS NULL THEN 1 ELSE 0 END,
    CASE WHEN expiration_date IS NULL THEN received_at ELSE expiration_date END ASC, received_at ASC`).all(itemId)
    .filter((lot) => !lot.expirationDate || lot.expirationDate >= cutoff)
}

function unallocatedStock(database, item) {
  return database.prepare("SELECT quantity, unit, type FROM inventory_movements WHERE item_id = ? AND lot_id IS NULL").all(item.id).reduce((stock, movement) => {
    const quantity = toBase(database, item, movement)
    return stock + (movement.type === 'entrada' ? quantity : -quantity)
  }, 0)
}

export function availableStockFor(database, item, referenceDate = null) {
  // El stock disponible excluye lotes caducados y combina lotes con movimientos sin lote.
  assertBaseUnit(item)
  const lotStock = lotBalances(database, item.id, referenceDate).reduce((sum, lot) => sum + lot.remainingQuantity, 0)
  return Math.max(0, unallocatedStock(database, item) + lotStock)
}

function updateLot(database, lotId, delta) {
  const lot = database.prepare('SELECT remaining_quantity AS remainingQuantity FROM inventory_lots WHERE id = ?').get(lotId)
  if (!lot || lot.remainingQuantity + delta < -0.000001) throw new AppError(409, 'La cantidad disponible del lote no es suficiente.', 'LOT_STOCK_INSUFFICIENT')
  database.prepare('UPDATE inventory_lots SET remaining_quantity = ? WHERE id = ?').run(Math.max(0, lot.remainingQuantity + delta), lotId)
}

export function recordMovement(database, { item, type, quantity, reason, orderId = null, createdBy = null, lotAllocations = [] }) {
  // Cada movimiento conserva el historial y relaciona, cuando corresponde, sus lotes afectados.
  assertBaseUnit(item)
  if (!Number.isFinite(quantity) || quantity <= 0) throw new AppError(400, 'La cantidad del movimiento debe ser mayor que cero.', 'VALIDATION_ERROR')
  const movementId = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  database.prepare(`INSERT INTO inventory_movements (id, item_id, lot_id, type, quantity, unit, reason, order_id, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(movementId, item.id, lotAllocations[0]?.lotId || null, type, quantity, item.baseUnit, reason, orderId, createdBy, createdAt)
  const allocationInsert = database.prepare('INSERT INTO inventory_movement_lots (id, movement_id, lot_id, quantity) VALUES (?, ?, ?, ?)')
  lotAllocations.forEach(({ lotId, quantity: allocated }) => {
    allocationInsert.run(crypto.randomUUID(), movementId, lotId, allocated)
    updateLot(database, lotId, type === 'salida' ? -allocated : allocated)
  })
  return { movementId, createdAt }
}

export function allocateConsumption(database, item, quantity, options = {}) {
  // El consumo se asigna por FEFO y se registra como una salida indivisible.
  assertBaseUnit(item)
  const requested = Number(quantity)
  const available = availableStockFor(database, item, options.referenceDate)
  if (available + 0.000001 < requested) throw new AppError(409, `Stock insuficiente para ${item.name}.`, 'INSUFFICIENT_STOCK', { itemId: item.id, itemName: item.name, requestedQuantity: requested, maxPreparable: available, limitingItem: item.name, unit: item.baseUnit })
  let remaining = requested
  const allocations = []
  for (const lot of lotBalances(database, item.id, options.referenceDate)) {
    if (remaining <= 0) break
    const allocated = Math.min(remaining, lot.remainingQuantity)
    allocations.push({ lotId: lot.id, quantity: allocated })
    remaining -= allocated
  }
  const movement = recordMovement(database, { item, type: 'salida', quantity: requested, reason: options.reason || 'Consumo de inventario', orderId: options.orderId, createdBy: options.createdBy, lotAllocations: allocations })
  return { ...movement, allocations }
}
