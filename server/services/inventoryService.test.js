import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { stockFor, availableStockFor, allocateConsumption } from './inventoryService.js'
import { expireInventoryLots } from './expirationService.js'

describe('lotes, FEFO y stock utilizable', () => {
  let database
  afterEach(() => database?.close())

  function fixture() {
    database = openDatabase(':memory:'); migrateDatabase(database)
    const now = new Date().toISOString()
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)').run('flour', 'Harina', 'Ingrediente', 'g', now, now)
    return database
  }

  function lot(id, quantity, expirationDate, receivedAt) {
    database.prepare('INSERT INTO inventory_lots (id, item_id, quantity, remaining_quantity, expiration_date, received_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, 'flour', quantity, quantity, expirationDate, receivedAt)
  }

  it('no permite metadata de unidad ausente y conserva conversiones base', () => {
    fixture()
    expect(() => stockFor(database, { id: 'flour', name: 'Harina' })).toThrow('unidad base válida')
    database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('entry', 'flour', 'entrada', 1, 'kg', 'Prueba', new Date().toISOString())
    expect(stockFor(database, { id: 'flour', name: 'Harina', baseUnit: 'g' })).toBe(1000)
  })

  it('consume lotes fechados primero, después no fechados, sin usar vencidos', () => {
    fixture()
    lot('expired', 500, '2026-01-01', '2025-12-01T00:00:00.000Z')
    lot('soon', 300, '2026-12-01', '2026-10-01T00:00:00.000Z')
    lot('later', 300, '2027-01-01', '2026-10-02T00:00:00.000Z')
    database.prepare('INSERT INTO inventory_movements (id, item_id, lot_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('expired-entry', 'flour', 'expired', 'entrada', 500, 'g', 'Entrada', '2025-12-01T00:00:00.000Z')
    database.prepare('INSERT INTO inventory_movements (id, item_id, lot_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('soon-entry', 'flour', 'soon', 'entrada', 300, 'g', 'Entrada', '2026-10-01T00:00:00.000Z')
    database.prepare('INSERT INTO inventory_movements (id, item_id, lot_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('later-entry', 'flour', 'later', 'entrada', 300, 'g', 'Entrada', '2026-10-02T00:00:00.000Z')
    const item = { id: 'flour', name: 'Harina', baseUnit: 'g' }
    expect(availableStockFor(database, item, '2026-11-27')).toBe(600)
    const movement = allocateConsumption(database, item, 450, { referenceDate: '2026-11-27', reason: 'Prueba FEFO' })
    expect(movement.allocations).toEqual([{ lotId: 'soon', quantity: 300 }, { lotId: 'later', quantity: 150 }])
    expect(database.prepare('SELECT remaining_quantity AS remaining FROM inventory_lots WHERE id = ?').get('soon').remaining).toBe(0)
    expect(database.prepare('SELECT remaining_quantity AS remaining FROM inventory_lots WHERE id = ?').get('later').remaining).toBe(150)
  })

  it('expira lotes de forma idempotente y conserva el movimiento automático', () => {
    fixture(); lot('old', 120, '2026-11-01', '2026-10-01T00:00:00.000Z')
    const result = expireInventoryLots(database, '2026-11-27')
    expect(result.expiredLots).toBe(1)
    expect(database.prepare('SELECT remaining_quantity AS remaining FROM inventory_lots WHERE id = ?').get('old').remaining).toBe(0)
    expect(database.prepare("SELECT COUNT(*) AS count FROM inventory_movements WHERE reason LIKE 'Expiración automática%'").get().count).toBe(1)
    expect(expireInventoryLots(database, '2026-11-27').expiredLots).toBe(0)
  })
})
