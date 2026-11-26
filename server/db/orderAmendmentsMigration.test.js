import { describe, expect, it } from 'vitest'
import { openDatabase } from './connection.js'
import { migrateDatabase } from './migrate.js'

describe('migración de modificaciones y cancelaciones', () => {
  it('agrega auditoría aditiva sin alterar pedidos, snapshots, pagos ni movimientos', () => {
    const database = openDatabase(':memory:')
    migrateDatabase(database)
    const now = '2026-11-26T12:00:00.000Z'
    database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('administrador', 'Administrador')
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('admin', 'Admin', 'admin@example.local', 'hash', 'administrador', now, now)
    database.prepare('INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run('cat', 'Menú', now, now)
    database.prepare('INSERT INTO products (id, category_id, name, price_minor, updated_at) VALUES (?, ?, ?, ?, ?)').run('prod', 'cat', 'Hamburguesa', 1000, now)
    database.prepare('INSERT INTO orders (id, number, cashier_id, payment_policy, status, payment_status, subtotal_minor, discount_minor, total_minor, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run('order', '1001', 'admin', 'after_preparation', 'pendiente', 'pendiente', 1000, 0, 1000, now, now)
    database.prepare('INSERT INTO order_items (id, order_id, product_id, product_name, quantity, unit_price_minor) VALUES (?, ?, ?, ?, ?, ?)').run('order-item', 'order', 'prod', 'Hamburguesa', 1, 1000)
    const beforeOrder = database.prepare('SELECT * FROM orders WHERE id = ?').get('order')
    const beforeItem = database.prepare('SELECT * FROM order_items WHERE id = ?').get('order-item')

    migrateDatabase(database)

    expect(database.prepare('SELECT * FROM orders WHERE id = ?').get('order')).toEqual(beforeOrder)
    expect(database.prepare('SELECT * FROM order_items WHERE id = ?').get('order-item')).toEqual(beforeItem)
    expect(database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('order_amendments', 'order_amendment_snapshots', 'order_inventory_adjustments', 'order_cancellations') ORDER BY name").all().map((row) => row.name)).toEqual(['order_amendment_snapshots', 'order_amendments', 'order_cancellations', 'order_inventory_adjustments'])
    expect(database.prepare("SELECT COUNT(*) AS count FROM pragma_table_info('order_items') WHERE name IN ('active', 'removed_at')").get().count).toBe(2)
    expect(database.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get().count).toBe(4)
    migrateDatabase(database)
    expect(database.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get().count).toBe(4)
    database.close()
  })
})
