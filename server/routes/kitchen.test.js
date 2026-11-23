import { afterEach, describe, expect, it } from 'vitest'
import { hashPassword } from '../auth/passwords.js'
import { createApp } from '../app.js'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { createAuthRouter } from './auth.js'
import { createKitchenRouter } from './kitchen.js'

describe('API de cocina', () => {
  let database; let server; let baseUrl
  afterEach(async () => { if (server) await new Promise((resolve) => server.close(resolve)); database?.close() })

  async function setup() {
    database = openDatabase(':memory:'); migrateDatabase(database)
    const app = createApp({ database, config: { sessionSecret: 'test-secret', nodeEnv: 'test' }, routes: [{ path: '/api/auth', router: createAuthRouter(database) }, { path: '/api/kitchen', router: createKitchenRouter(database) }] })
    server = app.listen(0); await new Promise((resolve) => server.once('listening', resolve)); baseUrl = `http://127.0.0.1:${server.address().port}`
    await fetch(`${baseUrl}/api/auth/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Admin', email: 'admin@test.local', password: 'una-clave-segura-123' }) })
    const now = new Date().toISOString()
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('kitchen', 'Cocina', 'kitchen@test.local', hashPassword('una-clave-cocina-123'), 'cocina', now, now)
    database.prepare('INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run('category', 'Principales', now, now)
    database.prepare('INSERT INTO products (id, category_id, name, price_minor, available, description, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('product', 'category', 'Sopa', 1000, 1, '', now)
    database.prepare('INSERT INTO orders (id, number, cashier_id, payment_policy, status, payment_status, subtotal_minor, discount_minor, total_minor, notes, consumption_applied, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run('order', '1001', (database.prepare('SELECT id FROM users WHERE role_id = ?').get('administrador')).id, 'after_preparation', 'en_preparacion', 'pendiente', 1000, 0, 1000, '', 1, now, now)
    database.prepare('INSERT INTO order_items (id, order_id, product_id, product_name, quantity, unit_price_minor) VALUES (?, ?, ?, ?, ?, ?)').run('order-item', 'order', 'product', 'Sopa', 1, 1000)
  }

  async function login(email, password) {
    const response = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) })
    return response.headers.get('set-cookie')
  }

  it('sirve la cola con nombres camelCase para administrador y cocina', async () => {
    await setup()
    const adminCookie = await login('admin@test.local', 'una-clave-segura-123')
    const kitchenCookie = await login('kitchen@test.local', 'una-clave-cocina-123')
    const adminResponse = await fetch(`${baseUrl}/api/kitchen/queue`, { headers: { cookie: adminCookie } })
    const kitchenResponse = await fetch(`${baseUrl}/api/kitchen/queue`, { headers: { cookie: kitchenCookie } })
    const queue = await kitchenResponse.json()
    expect(adminResponse.status).toBe(200)
    expect(kitchenResponse.status).toBe(200)
    expect(queue.queue.active[0]).toMatchObject({ id: 'order', createdAt: expect.any(String), consumptionApplied: 1, paymentStatus: 'pendiente', notes: '' })
    expect(queue.queue.active[0]).not.toHaveProperty('created_at')
    expect(queue.queue.active[0].items).toEqual([expect.objectContaining({ productId: 'product', name: 'Sopa', quantity: 1 })])
  }, 15000)

  it('rechaza acceso a cocina sin autenticación', async () => {
    await setup()
    expect((await fetch(`${baseUrl}/api/kitchen/queue`)).status).toBe(401)
  }, 15000)
})
