import { recordMovement } from './inventoryService.js'

function dateOnly(referenceDate = new Date(), timeZone = 'America/Mexico_City') {
  if (typeof referenceDate === 'string') return referenceDate.slice(0, 10)
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(referenceDate)
}

function transaction(database, callback) {
  database.exec('BEGIN IMMEDIATE')
  try { const result = callback(); database.exec('COMMIT'); return result } catch (error) { database.exec('ROLLBACK'); throw error }
}

export function expireInventoryLots(database, referenceDate = new Date(), { timeZone = 'America/Mexico_City' } = {}) {
  // La expiración convierte el remanente de cada lote vencido en una salida histórica.
  const cutoff = dateOnly(referenceDate, timeZone)
  return transaction(database, () => {
    const lots = database.prepare(`SELECT inventory_lots.id, inventory_lots.item_id AS itemId, inventory_lots.remaining_quantity AS remainingQuantity,
      inventory_lots.expiration_date AS expirationDate, inventory_items.id AS inventoryItemId, inventory_items.name, inventory_items.base_unit AS baseUnit
      FROM inventory_lots JOIN inventory_items ON inventory_items.id = inventory_lots.item_id
      WHERE inventory_lots.expiration_date IS NOT NULL AND inventory_lots.expiration_date < ? AND inventory_lots.remaining_quantity > 0
      ORDER BY inventory_lots.expiration_date, inventory_lots.received_at`).all(cutoff)
    lots.forEach((lot) => recordMovement(database, { item: { id: lot.inventoryItemId, name: lot.name, baseUnit: lot.baseUnit }, type: 'salida', quantity: lot.remainingQuantity, reason: `Expiración automática del lote (${lot.expirationDate})`, lotAllocations: [{ lotId: lot.id, quantity: lot.remainingQuantity }] }))
    return { expiredLots: lots.length, expiredQuantity: lots.reduce((sum, lot) => sum + lot.remainingQuantity, 0), referenceDate: cutoff }
  })
}

export function startExpirationService(database, { intervalMs = 15 * 60 * 1000, timeZone = 'America/Mexico_City', logger = console } = {}) {
  // Se ejecuta una revisión inmediata y después periódica para mantener alertas y existencias coherentes.
  const run = () => { try { expireInventoryLots(database, new Date(), { timeZone }) } catch (error) { logger.error('No se pudo actualizar la expiración de inventario.', error) } }
  run()
  const timer = setInterval(run, intervalMs)
  timer.unref?.()
  return () => clearInterval(timer)
}
