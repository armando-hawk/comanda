import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { hashPassword } from '../auth/passwords.js'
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

  it('permite al administrador registrar una entrada con CSRF y persiste stock e historial', async () => {
    const cookie = await setup()
    insertItem('entry-item', 'Harina', 'g')
    const csrfResponse = await fetch(`${baseUrl}/api/auth/csrf`, { headers: { cookie } })
    const csrfToken = (await csrfResponse.json()).csrfToken
    const created = await fetch(`${baseUrl}/api/inventory/movements`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ itemId: 'entry-item', type: 'entrada', quantity: 250, unit: 'g', reason: 'Recepción de proveedor' }) })
    expect(created.status).toBe(201)
    const movementId = (await created.json()).movementId
    const history = await fetch(`${baseUrl}/api/inventory/movements`, { headers: { cookie } })
    expect((await history.json()).movements).toEqual(expect.arrayContaining([expect.objectContaining({ id: movementId, itemId: 'entry-item', type: 'entrada', quantity: 250, unit: 'g', reason: 'Recepción de proveedor' })]))
    const stock = await fetch(`${baseUrl}/api/inventory`, { headers: { cookie } })
    expect((await stock.json()).items.find((item) => item.id === 'entry-item').currentStock).toBe(250)
  })

  it('rechaza una mutación sin CSRF y no permite que un cajero registre entradas', async () => {
    const adminCookie = await setup()
    insertItem('protected-item', 'Leche', 'L')
    const withoutCsrf = await fetch(`${baseUrl}/api/inventory/movements`, { method: 'POST', headers: { cookie: adminCookie, 'content-type': 'application/json' }, body: JSON.stringify({ itemId: 'protected-item', type: 'entrada', quantity: 1, unit: 'L' }) })
    expect(withoutCsrf.status).toBe(403)
    expect((await withoutCsrf.json()).error.code).toBe('CSRF_INVALID')

    const now = new Date().toISOString()
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('cashier', 'Cajero', 'cash@test.local', hashPassword('una-clave-cajero-123'), 'cajero', now, now)
    const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'cash@test.local', password: 'una-clave-cajero-123' }) })
    const cashierCookie = login.headers.get('set-cookie')
    const forbidden = await fetch(`${baseUrl}/api/inventory/movements`, { method: 'POST', headers: { cookie: cashierCookie, 'content-type': 'application/json' }, body: JSON.stringify({ itemId: 'protected-item', type: 'entrada', quantity: 1, unit: 'L' }) })
    expect(forbidden.status).toBe(403)
    expect((await forbidden.json()).error.code).toBe('FORBIDDEN')
  })
})
