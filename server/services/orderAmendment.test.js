import { afterEach, describe, expect, it } from 'vitest'
import { AppError } from '../errors.js'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { cancelOrder, createOrder, modifyOrder, confirmOrder, registerPayment } from './orderService.js'
import { transitionOrder } from './kitchenService.js'

function fixture(stock = 1000) {
  const database = openDatabase(':memory:')
  migrateDatabase(database)
  const now = new Date().toISOString()
  database.prepare('INSERT INTO roles (id, name) VALUES (?, ?), (?, ?), (?, ?)').run('administrador', 'Administrador', 'cajero', 'Cajero', 'cocina', 'Cocina')
  database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?)').run('admin', 'Admin', 'admin@test.local', 'hash', 'administrador', now, now, 'cashier', 'Cajero', 'cash@test.local', 'hash', 'cajero', now, now, 'kitchen', 'Cocina', 'kitchen@test.local', 'hash', 'cocina', now, now)
  database.prepare('INSERT INTO restaurant_settings (id, payment_policy, kitchen_capacity, banner, updated_at) VALUES (1, ?, ?, ?, ?)').run('after_preparation', 1, 'turno', now)
  database.prepare('INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run('cat', 'Menú', now, now)
  database.prepare('INSERT INTO products (id, category_id, name, price_minor, available, description, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?)').run('burger', 'cat', 'Hamburguesa', 1000, 1, '', now, 'soup', 'cat', 'Sopa', 1500, 1, '', now)
  database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?)').run('flour', 'Harina', 'Ingrediente', 'g', 0, now, now, 'cheese', 'Queso', 'Ingrediente', 'g', 0, now, now)
  database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('initial-flour', 'flour', 'entrada', stock, 'g', 'Inicial', now)
  database.prepare('INSERT INTO recipes (id, product_id, instructions, updated_at) VALUES (?, ?, ?, ?), (?, ?, ?, ?)').run('burger-recipe', 'burger', '', now, 'soup-recipe', 'soup', '', now)
  database.prepare('INSERT INTO recipe_ingredients (recipe_id, item_id, quantity, unit) VALUES (?, ?, ?, ?), (?, ?, ?, ?)').run('burger-recipe', 'flour', 10, 'g', 'soup-recipe', 'flour', 20, 'g')
  database.prepare('INSERT INTO shifts (id, cashier_id, authorized_by, status, starts_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('shift', 'cashier', 'admin', 'activo', now, now, now)
  return database
}

const admin = { id: 'admin', role: 'administrador' }
const cashier = { id: 'cashier', role: 'cajero' }

describe('modificación y cancelación de pedidos', () => {
  let database
  afterEach(() => database?.close())

  it('modifica una orden no confirmada sin crear movimientos y conserva el precio original', () => {
    database = fixture()
    const order = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, admin)
    const modified = modifyOrder(database, order.id, { items: [{ productId: 'burger', quantity: 2 }], notes: 'Sin cebolla' }, admin)

    expect(modified.totalMinor).toBe(2000)
    expect(database.prepare('SELECT quantity, unit_price_minor AS price FROM order_items WHERE order_id = ? AND active = 1').get(order.id)).toEqual({ quantity: 2, price: 1000 })
    expect(database.prepare('SELECT quantity FROM order_recipe_snapshots WHERE order_item_id = ?').get(database.prepare('SELECT id FROM order_items WHERE order_id = ?').get(order.id).id).quantity).toBe(10)
    expect(database.prepare('SELECT COUNT(*) AS count FROM inventory_movements WHERE order_id = ?').get(order.id).count).toBe(0)
  })

  it('reconcilia diferencias de una orden confirmada en cola y evita duplicar compensaciones', () => {
    database = fixture()
    const first = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, admin)
    confirmOrder(database, first.id, admin)
    const waiting = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, admin)
    expect(confirmOrder(database, waiting.id, admin).status).toBe('pendiente')

    modifyOrder(database, waiting.id, { items: [{ productId: 'burger', quantity: 2 }] }, admin)
    modifyOrder(database, waiting.id, { items: [{ productId: 'burger', quantity: 1 }] }, admin)

    expect(database.prepare("SELECT COUNT(*) AS count FROM order_inventory_adjustments WHERE order_id = ? AND type = 'salida'").get(waiting.id).count).toBe(1)
    expect(database.prepare("SELECT COUNT(*) AS count FROM order_inventory_adjustments WHERE order_id = ? AND type = 'entrada'").get(waiting.id).count).toBe(1)
    expect(database.prepare('SELECT quantity FROM order_items WHERE order_id = ? AND active = 1').get(waiting.id).quantity).toBe(1)
  })

  it('revierte una modificación si no existe stock adicional suficiente', () => {
    database = fixture(30)
    const first = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, admin)
    confirmOrder(database, first.id, admin)
    const waiting = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, admin)
    confirmOrder(database, waiting.id, admin)
    expect(() => modifyOrder(database, waiting.id, { items: [{ productId: 'soup', quantity: 100 }] }, admin)).toThrow(expect.objectContaining({ code: 'INSUFFICIENT_STOCK' }))
    expect(database.prepare('SELECT product_id AS productId, quantity FROM order_items WHERE order_id = ? AND active = 1').get(waiting.id)).toEqual({ productId: 'burger', quantity: 1 })
    expect(database.prepare('SELECT COUNT(*) AS count FROM order_amendments WHERE order_id = ?').get(waiting.id).count).toBe(0)
  })

  it('en preparación no restaura automáticamente y permite devolver sólo insumos explícitos al cancelar', () => {
    database = fixture()
    const order = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, admin)
    confirmOrder(database, order.id, admin)
    const before = database.prepare("SELECT SUM(CASE WHEN type = 'entrada' THEN quantity ELSE -quantity END) AS stock FROM inventory_movements WHERE item_id = 'flour'").get().stock
    modifyOrder(database, order.id, { items: [{ productId: 'burger', quantity: 1 }], acknowledgePreparation: true }, admin)
    expect(database.prepare("SELECT COUNT(*) AS count FROM order_inventory_adjustments WHERE order_id = ? AND type = 'entrada'").get(order.id).count).toBe(0)
    cancelOrder(database, order.id, { reason: 'Cliente canceló', acknowledgePreparation: true, restoreUnused: [{ itemId: 'flour', quantity: 10, unit: 'g' }] }, admin)
    expect(database.prepare("SELECT SUM(CASE WHEN type = 'entrada' THEN quantity ELSE -quantity END) AS stock FROM inventory_movements WHERE item_id = 'flour'").get().stock).toBe(before + 10)
    expect(database.prepare('SELECT inventory_restored AS restored FROM order_cancellations WHERE order_id = ?').get(order.id).restored).toBe(1)
    expect(() => cancelOrder(database, order.id, { reason: 'Segundo intento', acknowledgePreparation: true }, admin)).toThrow(expect.objectContaining({ code: 'ORDER_ALREADY_CANCELLED' }))
  })

  it('bloquea modificaciones y cancelaciones de órdenes pagadas sin tocar el historial financiero', () => {
    database = fixture()
    const order = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, cashier)
    registerPayment(database, order.id, { method: 'Efectivo' }, cashier)
    expect(() => modifyOrder(database, order.id, { items: [{ productId: 'burger', quantity: 2 }] }, cashier)).toThrow(expect.objectContaining({ code: 'ORDER_PAID' }))
    expect(() => cancelOrder(database, order.id, { reason: 'No procede' }, cashier)).toThrow(expect.objectContaining({ code: 'ORDER_PAID' }))
    expect(database.prepare('SELECT COUNT(*) AS count FROM payments WHERE order_id = ?').get(order.id).count).toBe(1)
  })

  it('rechaza a cocina y mantiene autorización de cajero con turno activo', () => {
    database = fixture()
    const order = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, cashier)
    expect(() => modifyOrder(database, order.id, { items: [{ productId: 'burger', quantity: 2 }] }, { id: 'kitchen', role: 'cocina' })).toThrow(expect.objectContaining({ status: 403 }))
    expect(modifyOrder(database, order.id, { items: [{ productId: 'burger', quantity: 2 }] }, cashier).totalMinor).toBe(2000)
  })

  it('no permite aumentar una línea existente después de deshabilitar o archivar el producto', () => {
    database = fixture()
    const order = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, cashier)
    database.prepare('UPDATE products SET available = 0 WHERE id = ?').run('burger')
    expect(() => modifyOrder(database, order.id, { items: [{ productId: 'burger', quantity: 2 }] }, cashier)).toThrow('no está disponible')
    database.prepare('UPDATE products SET available = 1, archived = 1 WHERE id = ?').run('burger')
    expect(() => modifyOrder(database, order.id, { items: [{ productId: 'burger', quantity: 2 }] }, cashier)).toThrow('no está disponible')
  })

  it('bloquea cambios y cancelación después del despacho de cocina', () => {
    database = fixture()
    const order = createOrder(database, { items: [{ productId: 'burger', quantity: 1 }] }, admin)
    confirmOrder(database, order.id, admin)
    transitionOrder(database, order.id, 'listo', { id: 'kitchen', role: 'cocina' })
    expect(() => modifyOrder(database, order.id, { items: [{ productId: 'burger', quantity: 2 }] }, admin)).toThrow(expect.objectContaining({ code: 'ORDER_DISPATCHED' }))
    expect(() => cancelOrder(database, order.id, { reason: 'Después de despacho' }, admin)).toThrow(expect.objectContaining({ code: 'ORDER_DISPATCHED' }))
  })
})
