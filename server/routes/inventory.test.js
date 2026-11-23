import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { createAuthRouter } from './auth.js'
import { createInventoryRouter } from './inventory.js'

describe('API de inventario', () => {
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
    const app = createApp({ database, config: { sessionSecret: 'test-secret', nodeEnv: 'test' }, routes: [{ path: '/api/auth', router: createAuthRouter(database) }, { path: '/api/inventory', router: createInventoryRouter(database) }] })
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
    await fetch(`${baseUrl}/api/auth/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Admin', email: 'admin@test.local', password: 'una-clave-segura-123' }) })
    const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@test.local', password: 'una-clave-segura-123' }) })
    return login.headers.get('set-cookie')
  }

  function insertItem(id, name, baseUnit) {
    const timestamp = new Date().toISOString()
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, quantity_precision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, name, 'Ingrediente', baseUnit, 0, baseUnit === 'pza' || baseUnit === 'pieza' ? 0 : 2, timestamp, timestamp)
  }

  function insertMovement(id, itemId, quantity, unit) {
    database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, itemId, 'entrada', quantity, unit, 'Prueba aislada', new Date().toISOString())
  }

  it('calcula stock en la unidad base real de gramos, kilogramos, mililitros, litros y piezas', async () => {
    const cookie = await setup()
    insertItem('grams', 'Harina gramos', 'g'); insertMovement('grams-movement', 'grams', 2, 'kg')
    insertItem('kilograms', 'Harina kilogramos', 'kg'); insertMovement('kilograms-movement', 'kilograms', 500, 'g')
    insertItem('milliliters', 'Agua mililitros', 'ml'); insertMovement('milliliters-movement', 'milliliters', 1, 'L')
    insertItem('liters', 'Agua litros', 'L'); insertMovement('liters-movement', 'liters', 500, 'ml')
    insertItem('pieces', 'Pan piezas', 'pza'); insertMovement('pieces-movement', 'pieces', 3, 'pza')

    const response = await fetch(`${baseUrl}/api/inventory`, { headers: { cookie } })
    const payload = await response.json()
    const stocks = Object.fromEntries(payload.items.map((item) => [item.id, item.currentStock]))

    expect(response.status).toBe(200)
    expect(stocks).toMatchObject({ grams: 2000, kilograms: 0.5, milliliters: 1000, liters: 0.5, pieces: 3 })
  })

  it('devuelve un error controlado por unidades inválidas y mantiene Express disponible', async () => {
    const cookie = await setup()
    insertItem('invalid', 'Dato inconsistente', 'g')
    insertMovement('invalid-movement', 'invalid', 1, 'ml')

    const failed = await fetch(`${baseUrl}/api/inventory`, { headers: { cookie } })
    const health = await fetch(`${baseUrl}/api/health`)

    expect(failed.status).toBe(500)
    expect((await failed.json()).error.code).toBe('INTERNAL_ERROR')
    expect(health.status).toBe(200)
    expect((await health.json()).ok).toBe(true)
  })
})
