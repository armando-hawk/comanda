import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { createAuthRouter } from './auth.js'
import { createKitchenRouter } from './kitchen.js'
import { createOrdersRouter } from './orders.js'

describe('API de modificaciones y cancelaciones de pedidos', () => {
  let database
  let server
  let baseUrl

  afterEach(async () => {
    if (server) await new Promise((resolve) => server.close(resolve))
    database?.close()
  })

  async function setup() {
    database = openDatabase(':memory:')
    migrateDatabase(database)
    const app = createApp({ database, config: { sessionSecret: 'test-secret', nodeEnv: 'test' }, routes: [{ path: '/api/auth', router: createAuthRouter(database) }, { path: '/api/orders', router: createOrdersRouter(database) }, { path: '/api/kitchen', router: createKitchenRouter(database) }] })
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
    await fetch(`${baseUrl}/api/auth/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Admin', email: 'admin@test.local', password: 'una-clave-segura-123' }) })
    const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@test.local', password: 'una-clave-segura-123' }) })
    const cookie = login.headers.get('set-cookie')
    const user = database.prepare('SELECT id FROM users WHERE email = ?').get('admin@test.local')
    const now = new Date().toISOString()
    database.prepare('INSERT INTO restaurant_settings (id, payment_policy, kitchen_capacity, banner, updated_at) VALUES (1, ?, ?, ?, ?)').run('after_preparation', 1, 'turno', now)
    database.prepare('INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run('cat', 'Menú', now, now)
    database.prepare('INSERT INTO products (id, category_id, name, price_minor, available, description, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('burger', 'cat', 'Hamburguesa', 1000, 1, '', now)
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('flour', 'Harina', 'Ingrediente', 'g', 0, now, now)
    database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('flour-stock', 'flour', 'entrada', 100, 'g', 'Inicial', now)
    database.prepare('INSERT INTO recipes (id, product_id, instructions, updated_at) VALUES (?, ?, ?, ?)').run('recipe', 'burger', '', now)
    database.prepare('INSERT INTO recipe_ingredients (recipe_id, item_id, quantity, unit) VALUES (?, ?, ?, ?)').run('recipe', 'flour', 10, 'g')
    const csrf = await fetch(`${baseUrl}/api/auth/csrf`, { headers: { cookie } })
    return { cookie, csrfToken: (await csrf.json()).csrfToken, user }
  }

  it('permite modificar y cancelar por HTTP, y retira la orden cancelada de cocina', async () => {
    const { cookie, csrfToken } = await setup()
    const headers = { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }
    const created = await fetch(`${baseUrl}/api/orders`, { method: 'POST', headers, body: JSON.stringify({ items: [{ productId: 'burger', quantity: 1 }] }) })
    const order = (await created.json()).order
    expect(created.status).toBe(201)

    const modified = await fetch(`${baseUrl}/api/orders/${order.id}`, { method: 'PUT', headers, body: JSON.stringify({ items: [{ productId: 'burger', quantity: 2 }], reason: 'Cliente agregó una pieza' }) })
    expect(modified.status).toBe(200)
    expect((await modified.json()).order).toMatchObject({ id: order.id, totalMinor: 2000, status: 'pendiente' })

    const cancelled = await fetch(`${baseUrl}/api/orders/${order.id}/cancel`, { method: 'POST', headers, body: JSON.stringify({ reason: 'Cliente desistió' }) })
    expect(cancelled.status).toBe(200)
    expect((await cancelled.json()).order).toMatchObject({ id: order.id, status: 'cancelado', cancellationReason: 'Cliente desistió' })

    const listed = await fetch(`${baseUrl}/api/orders`, { headers: { cookie } })
    expect((await listed.json()).orders[0]).toMatchObject({ id: order.id, status: 'cancelado', amendmentCount: 2, requirements: [{ itemId: 'flour', quantity: 20, unit: 'g' }] })
    const kitchen = await fetch(`${baseUrl}/api/kitchen/queue`, { headers: { cookie } })
    const queue = (await kitchen.json()).queue
    expect([...queue.active, ...queue.pending, ...queue.completed].some((entry) => entry.id === order.id)).toBe(false)
    expect((await fetch(`${baseUrl}/api/health`)).status).toBe(200)
  })
})
