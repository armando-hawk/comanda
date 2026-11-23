import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { getKitchenQueue, startOrder, transitionOrder } from './kitchenService.js'

function fixture() {
  const database = openDatabase(':memory:'); migrateDatabase(database); const now = new Date().toISOString()
  database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('cocina', 'Cocina')
  database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('kitchen', 'Cocina', 'kitchen@test.local', 'hash', 'cocina', now, now)
  database.prepare('INSERT INTO restaurant_settings (id, payment_policy, kitchen_capacity, banner, updated_at) VALUES (1, ?, ?, ?, ?)').run('after_preparation', 1, 'turno', now)
  const order = database.prepare('INSERT INTO orders (id, number, cashier_id, payment_policy, status, payment_status, subtotal_minor, discount_minor, total_minor, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  order.run('order-1', '1001', 'kitchen', 'after_preparation', 'pendiente', 'pendiente', 100, 0, 100, '2026-01-01T10:00:00.000Z', now)
  order.run('order-2', '1002', 'kitchen', 'after_preparation', 'pendiente', 'pendiente', 100, 0, 100, '2026-01-01T10:01:00.000Z', now)
  return database
}

describe('cola FIFO y capacidad de cocina', () => {
  let database
  afterEach(() => database?.close())
  it('mantiene FIFO y no supera la capacidad activa', () => {
    database = fixture(); const user = { id: 'kitchen', role: 'cocina' }
    expect(getKitchenQueue(database).pending.map((order) => order.id)).toEqual(['order-1', 'order-2'])
    startOrder(database, 'order-1', user)
    expect(() => startOrder(database, 'order-2', user)).toThrow('capacidad')
    transitionOrder(database, 'order-1', 'listo', user)
    expect(startOrder(database, 'order-2', user).status).toBe('en_preparacion')
  })

  it('devuelve la cola con el contrato camelCase que consume React', () => {
    database = fixture()
    const order = getKitchenQueue(database).pending[0]
    expect(order).toMatchObject({ createdAt: '2026-01-01T10:00:00.000Z', consumptionApplied: 0, paymentStatus: 'pendiente', paymentPolicy: 'after_preparation' })
    expect(order).not.toHaveProperty('created_at')
    expect(order).not.toHaveProperty('consumption_applied')
  })
})
