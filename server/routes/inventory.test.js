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

  async function csrfFor(cookie) {
    const response = await fetch(`${baseUrl}/api/auth/csrf`, { headers: { cookie } })
    return (await response.json()).csrfToken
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

    expect(failed.status).toBe(409)
    expect((await failed.json()).error.code).toBe('INVENTORY_UNIT_INVALID')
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

  it('crea un artículo de conteo y su stock inicial de forma atómica', async () => {
    const cookie = await setup()
    const csrfToken = await csrfFor(cookie)
    const response = await fetch(`${baseUrl}/api/inventory/items`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Queso rebanado', type: 'Ingrediente', measurementFamily: 'unidades', countLabelSingular: 'rebanada', countLabelPlural: 'rebanadas', initialStock: 20, minimumStock: 5, purchasePresentation: { name: 'Paquete', quantity: 20, unit: 'pza' } }) })
    const payload = await response.json()

    expect(response.status).toBe(201)
    expect(payload.item).toMatchObject({ name: 'Queso rebanado', type: 'Ingrediente', baseUnit: 'pza', countLabelPlural: 'rebanadas', currentStock: 20 })
    expect(database.prepare('SELECT COUNT(*) AS count FROM inventory_movements WHERE item_id = ?').get(payload.item.id).count).toBe(1)
  })

  it('normaliza entradas por presentación y mantiene disponible la entrada directa', async () => {
    const cookie = await setup()
    const csrfToken = await csrfFor(cookie)
    const created = await fetch(`${baseUrl}/api/inventory/items`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Queso', type: 'Ingrediente', measurementFamily: 'unidades', countLabelSingular: 'rebanada', countLabelPlural: 'rebanadas', purchasePresentation: { name: 'Paquete', quantity: 20, unit: 'pza' } }) })
    const item = (await created.json()).item
    const packageEntry = await fetch(`${baseUrl}/api/inventory/movements`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ itemId: item.id, type: 'entrada', quantity: 3, purchasePresentation: true, reason: 'Compra semanal' }) })
    const directEntry = await fetch(`${baseUrl}/api/inventory/movements`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ itemId: item.id, type: 'entrada', quantity: 2, unit: 'pza', reason: 'Ajuste manual' }) })
    const inventory = await fetch(`${baseUrl}/api/inventory`, { headers: { cookie } })

    expect(packageEntry.status).toBe(201)
    expect(directEntry.status).toBe(201)
    expect((await inventory.json()).items.find((entry) => entry.id === item.id)).toMatchObject({ currentStock: 62, purchasePresentation: { name: 'Paquete', quantity: 20 } })
    expect(database.prepare('SELECT purchase_presentation_name AS name, purchase_presentation_quantity AS quantity, purchase_presentation_units AS units, quantity, unit FROM inventory_movements WHERE item_id = ? AND purchase_presentation_name IS NOT NULL').get(item.id)).toMatchObject({ name: 'Paquete', quantity: 20, units: 3, quantity: 60, unit: 'pza' })
  })

  it('acepta entradas sin fecha para artículos con configuración histórica de caducidad', async () => {
    const cookie = await setup()
    const csrfToken = await csrfFor(cookie)
    const now = new Date().toISOString()
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, expiration_tracking, quantity_precision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run('legacy-expiration', 'Artículo histórico', 'Ingrediente', 'g', 0, 1, 2, now, now)

    const response = await fetch(`${baseUrl}/api/inventory/movements`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ itemId: 'legacy-expiration', type: 'entrada', quantity: 250, unit: 'g', reason: 'Entrada sin fecha' }) })

    expect(response.status).toBe(201)
    expect(database.prepare('SELECT expiration_tracking AS expirationTracking FROM inventory_items WHERE id = ?').get('legacy-expiration').expirationTracking).toBe(1)
  })

  it('rechaza creación no autorizada y revierte un artículo si falla su stock inicial', async () => {
    const adminCookie = await setup()
    const csrfToken = await csrfFor(adminCookie)
    const failed = await fetch(`${baseUrl}/api/inventory/items`, { method: 'POST', headers: { cookie: adminCookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Artículo de alto valor', type: 'Suministro', measurementFamily: 'peso', initialStock: 10, highValue: true }) })
    const count = database.prepare("SELECT COUNT(*) AS count FROM inventory_items WHERE name = 'Artículo de alto valor'").get().count

    const now = new Date().toISOString()
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('cashier-create', 'Cajero', 'cashier-create@test.local', hashPassword('una-clave-cajero-123'), 'cajero', now, now)
    const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'cashier-create@test.local', password: 'una-clave-cajero-123' }) })
    const forbidden = await fetch(`${baseUrl}/api/inventory/items`, { method: 'POST', headers: { cookie: login.headers.get('set-cookie'), 'content-type': 'application/json' }, body: JSON.stringify({ name: 'No permitido', type: 'Ingrediente', measurementFamily: 'peso' }) })

    expect(failed.status).toBe(409)
    expect((await failed.json()).error.code).toBe('HIGH_VALUE_CONFIRMATION_REQUIRED')
    expect(count).toBe(0)
    expect(forbidden.status).toBe(403)
  })

  it('rechaza una fecha de caducidad si el stock inicial es cero y no crea el artículo', async () => {
    const cookie = await setup()
    const csrfToken = await csrfFor(cookie)
    const response = await fetch(`${baseUrl}/api/inventory/items`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Sin stock fechado', type: 'Ingrediente', measurementFamily: 'peso', initialStock: 0, expirationDate: '2026-12-01' }) })
    const payload = await response.json()

    expect(response.status).toBe(400)
    expect(payload.error.code).toBe('EXPIRATION_REQUIRES_STOCK')
    expect(database.prepare("SELECT COUNT(*) AS count FROM inventory_items WHERE name = 'Sin stock fechado'").get().count).toBe(0)
  })

  it('no permite cambiar la familia de un artículo con historial', async () => {
    const cookie = await setup()
    const csrfToken = await csrfFor(cookie)
    insertItem('immutable', 'Harina histórica', 'g'); insertMovement('immutable-movement', 'immutable', 100, 'g')
    const response = await fetch(`${baseUrl}/api/inventory/items/immutable`, { method: 'PUT', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Harina histórica', type: 'Ingrediente', measurementFamily: 'volumen', minimumStock: 0 }) })
    expect(response.status).toBe(409)
    expect((await response.json()).error.code).toBe('INVENTORY_FAMILY_LOCKED')
  })
})
