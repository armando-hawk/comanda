import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { AppError } from '../errors.js'
import { confirmOrder, createOrder, registerPayment, closeOrder } from './orderService.js'
import { transitionOrder } from './kitchenService.js'

function fixture() {
  const database = openDatabase(':memory:'); migrateDatabase(database)
  const now = new Date().toISOString()
  database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('cajero', 'Cajero')
  database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('cashier', 'Cajero', 'cash@test.local', 'hash', 'cajero', now, now)
  database.prepare('INSERT INTO restaurant_settings (id, payment_policy, kitchen_capacity, banner, updated_at) VALUES (1, ?, ?, ?, ?)').run('after_preparation', 1, 'turno', now)
  database.prepare('INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run('cat', 'Principales', now, now)
  database.prepare('INSERT INTO products (id, category_id, name, price_minor, available, description, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('prod', 'cat', 'Producto', 1000, 1, '', now)
  database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('item', 'Harina', 'Ingrediente', 'g', 0, now, now)
  database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('movement', 'item', 'entrada', 100, 'g', 'Inicial', now)
  database.prepare('INSERT INTO recipes (id, product_id, instructions, updated_at) VALUES (?, ?, ?, ?)').run('recipe', 'prod', '', now)
  database.prepare('INSERT INTO recipe_ingredients (recipe_id, item_id, quantity, unit) VALUES (?, ?, ?, ?)').run('recipe', 'item', 80, 'g')
  database.prepare('INSERT INTO shifts (id, cashier_id, authorized_by, status, starts_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('shift', 'cashier', 'cashier', 'activo', now, now, now)
  return database
}

describe('ordenes e inventario atómico', () => {
  let database
  afterEach(() => database?.close())
  it('confirma una orden una sola vez y nunca permite stock negativo', () => {
    database = fixture()
    const user = { id: 'cashier', role: 'cajero' }
    const order = createOrder(database, { items: [{ productId: 'prod', quantity: 1 }], discountMinor: 100 }, user)
    expect(order.totalMinor).toBe(900)
    expect(confirmOrder(database, order.id, user).alreadyConfirmed).toBe(false)
    expect(confirmOrder(database, order.id, user).alreadyConfirmed).toBe(true)
    expect(database.prepare("SELECT SUM(quantity) AS quantity FROM inventory_movements WHERE type = 'salida'").get().quantity).toBe(80)
  })

  it('calcula y persiste el descuento porcentual sin reinterpretar el importe histórico', () => {
    database = fixture()
    const user = { id: 'cashier', role: 'cajero' }
    const order = createOrder(database, { items: [{ productId: 'prod', quantity: 1 }], discountPercent: 10 }, user)
    expect(order).toMatchObject({ discountPercent: 10, discountMinor: 100 })
    expect(database.prepare('SELECT discount_percent AS percent, discount_minor AS minor FROM orders WHERE id = ?').get(order.id)).toEqual({ percent: 10, minor: 100 })
  })

  it('rechaza descuentos porcentuales fuera de 0 a 100', () => {
    database = fixture()
    const user = { id: 'cashier', role: 'cajero' }
    expect(() => createOrder(database, { items: [{ productId: 'prod', quantity: 1 }], discountPercent: 101 }, user)).toThrow('entre 0 y 100')
  })

  it('rechaza sin crear una salida si no hay stock suficiente', () => {
    database = fixture(); database.prepare("UPDATE inventory_movements SET quantity = 20 WHERE type = 'entrada'").run()
    const user = { id: 'cashier', role: 'cajero' }
    try { createOrder(database, { items: [{ productId: 'prod', quantity: 1 }] }, user); throw new Error('Se esperaba error') } catch (error) {
      expect(error).toBeInstanceOf(AppError)
      expect(error.details.failures[0]).toMatchObject({ itemName: 'Harina', requestedQuantity: 80, maxPreparable: 20, limitingItem: 'Harina', products: ['Producto'] })
    }
    expect(database.prepare('SELECT COUNT(*) AS count FROM orders').get().count).toBe(0)
    expect(database.prepare("SELECT COUNT(*) AS count FROM inventory_movements WHERE type = 'salida'").get().count).toBe(0)
  })

  it('consume existencias de conteo provenientes de una presentación sin duplicar la salida', () => {
    database = fixture()
    const now = new Date().toISOString()
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, count_label_singular, count_label_plural, purchase_presentation_name, purchase_presentation_quantity, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run('slices', 'Queso rebanado', 'Ingrediente', 'pza', 0, 'rebanada', 'rebanadas', 'Paquete', 20, now, now)
    database.prepare('DELETE FROM recipe_ingredients WHERE recipe_id = ?').run('recipe')
    database.prepare('INSERT INTO recipe_ingredients (recipe_id, item_id, quantity, unit) VALUES (?, ?, ?, ?)').run('recipe', 'slices', 2, 'pza')
    database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, purchase_presentation_name, purchase_presentation_quantity, purchase_presentation_units, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run('package-entry', 'slices', 'entrada', 60, 'pza', 'Compra semanal', 'Paquete', 20, 3, now)
    const user = { id: 'cashier', role: 'cajero' }
    const order = createOrder(database, { items: [{ productId: 'prod', quantity: 3 }] }, user)
    confirmOrder(database, order.id, user)
    confirmOrder(database, order.id, user)
    expect(database.prepare("SELECT SUM(quantity) AS quantity FROM inventory_movements WHERE item_id = 'slices' AND type = 'salida'").get().quantity).toBe(6)
    expect(database.prepare("SELECT COUNT(*) AS count FROM inventory_movements WHERE item_id = 'slices' AND type = 'salida'").get().count).toBe(1)
  })

  it('permite al administrador crear pedidos sin turno y conserva shift_id nulo', () => {
    database = fixture()
    const now = new Date().toISOString()
    database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('administrador', 'Administrador')
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('admin', 'Administrador', 'admin@test.local', 'hash', 'administrador', now, now)
    const order = createOrder(database, { items: [{ productId: 'prod', quantity: 1 }] }, { id: 'admin', role: 'administrador' })
    expect(order.id).toBeTruthy()
    expect(database.prepare('SELECT cashier_id AS cashierId, shift_id AS shiftId FROM orders WHERE id = ?').get(order.id)).toEqual({ cashierId: 'admin', shiftId: null })
  })

  it('sigue exigiendo turno activo al cajero', () => {
    database = fixture(); database.prepare('UPDATE shifts SET status = ?').run('cerrado')
    expect(() => createOrder(database, { items: [{ productId: 'prod', quantity: 1 }] }, { id: 'cashier', role: 'cajero' })).toThrow('turno autorizado y activo')
  })

  it('rechaza pedidos directos para productos manualmente deshabilitados o archivados', () => {
    database = fixture()
    database.prepare('UPDATE products SET available = 0 WHERE id = ?').run('prod')
    expect(() => createOrder(database, { items: [{ productId: 'prod', quantity: 1 }] }, { id: 'cashier', role: 'cajero' })).toThrow('no está disponible')
    database.prepare('UPDATE products SET available = 1, archived = 1 WHERE id = ?').run('prod')
    expect(() => createOrder(database, { items: [{ productId: 'prod', quantity: 1 }] }, { id: 'cashier', role: 'cajero' })).toThrow('no está disponible')
    expect(database.prepare('SELECT COUNT(*) AS count FROM orders').get().count).toBe(0)
  })

  it('conserva observaciones y sólo cierra después de preparar y cobrar', () => {
    database = fixture()
    const user = { id: 'cashier', role: 'cajero' }
    const order = createOrder(database, { items: [{ productId: 'prod', quantity: 1 }], notes: 'Sin salsa' }, user)
    expect(database.prepare('SELECT notes FROM orders WHERE id = ?').get(order.id).notes).toBe('Sin salsa')
    expect(() => closeOrder(database, order.id, user)).toThrow('lista y pagada')
    confirmOrder(database, order.id, user)
    transitionOrder(database, order.id, 'listo', user)
    registerPayment(database, order.id, { method: 'Efectivo' }, user)
    expect(closeOrder(database, order.id, user).status).toBe('cerrado')
    expect(closeOrder(database, order.id, user).alreadyClosed).toBe(true)
  })
})
