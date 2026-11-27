import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { createAuthRouter } from './auth.js'
import { createCatalogRouter } from './catalog.js'

describe('API de catálogo y disponibilidad efectiva', () => {
  let database
  let server
  let baseUrl

  afterEach(async () => {
    if (server) await new Promise((resolve) => server.close(resolve))
    database?.close()
  })

  async function setup({ stock = 100, minimumStock = 200 } = {}) {
    database = openDatabase(':memory:')
    migrateDatabase(database)
    const app = createApp({
      database,
      config: { sessionSecret: 'test-secret', nodeEnv: 'test' },
      routes: [
        { path: '/api/auth', router: createAuthRouter(database) },
        { path: '/api/catalog', router: createCatalogRouter(database) },
      ],
    })
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
    await fetch(`${baseUrl}/api/auth/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Admin', email: 'admin@test.local', password: 'una-clave-segura-123' }),
    })
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@test.local', password: 'una-clave-segura-123' }),
    })
    const cookie = login.headers.get('set-cookie')
    const csrfResponse = await fetch(`${baseUrl}/api/auth/csrf`, { headers: { cookie } })
    const csrfToken = (await csrfResponse.json()).csrfToken
    const now = new Date().toISOString()
    database.prepare('INSERT INTO restaurant_settings (id, payment_policy, kitchen_capacity, banner, updated_at) VALUES (1, ?, ?, ?, ?)').run('after_preparation', 3, 'turno', now)
    database.prepare('INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run('cat', 'Menú', now, now)
    database.prepare('INSERT INTO products (id, category_id, name, price_minor, available, description, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('burger', 'cat', 'Hamburguesa', 1000, 1, '', now)
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('flour', 'Harina', 'Ingrediente', 'g', minimumStock, now, now)
    if (stock > 0) database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('flour-stock', 'flour', 'entrada', stock, 'g', 'Inicial', now)
    database.prepare('INSERT INTO recipes (id, product_id, instructions, updated_at) VALUES (?, ?, ?, ?)').run('recipe', 'burger', '', now)
    database.prepare('INSERT INTO recipe_ingredients (recipe_id, item_id, quantity, unit) VALUES (?, ?, ?, ?)').run('recipe', 'flour', 10, 'g')
    return { cookie, csrfToken }
  }

  it('mantiene disponible un producto con stock bajo el mínimo pero con capacidad positiva', async () => {
    const { cookie } = await setup({ stock: 100, minimumStock: 200 })
    const response = await fetch(`${baseUrl}/api/catalog/products`, { headers: { cookie } })
    expect(response.status).toBe(200)
    expect((await response.json()).products[0]).toMatchObject({
      id: 'burger',
      manualAvailable: true,
      available: true,
      availabilityStatus: 'disponible',
      maxPreparable: 10,
    })
  })

  it('marca no disponible un producto cuando no puede preparar ninguna unidad', async () => {
    const { cookie } = await setup({ stock: 0, minimumStock: 0 })
    const product = (await (await fetch(`${baseUrl}/api/catalog/products`, { headers: { cookie } })).json()).products[0]
    expect(product).toMatchObject({ available: false, availabilityStatus: 'sin_stock', maxPreparable: 0, hasCompleteRecipe: true })
  })

  it('conserva la receta válida al deshabilitar manualmente un producto y al volverlo a habilitar', async () => {
    const { cookie } = await setup()
    database.prepare('UPDATE products SET available = 0 WHERE id = ?').run('burger')
    const disabled = (await (await fetch(`${baseUrl}/api/catalog/products`, { headers: { cookie } })).json()).products[0]

    expect(disabled).toMatchObject({ available: false, manualAvailable: false, availabilityStatus: 'deshabilitado', hasCompleteRecipe: true })
    database.prepare('UPDATE products SET available = 1 WHERE id = ?').run('burger')
    const enabled = (await (await fetch(`${baseUrl}/api/catalog/products`, { headers: { cookie } })).json()).products[0]
    expect(enabled).toMatchObject({ available: true, manualAvailable: true, availabilityStatus: 'disponible', hasCompleteRecipe: true })
  })

  it('identifica una receta genuinamente incompleta aunque el producto esté deshabilitado', async () => {
    const { cookie } = await setup()
    const now = new Date().toISOString()
    database.prepare('INSERT INTO products (id, category_id, name, price_minor, available, description, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('incomplete', 'cat', 'Producto incompleto', 1000, 0, '', now)
    const products = (await (await fetch(`${baseUrl}/api/catalog/products`, { headers: { cookie } })).json()).products

    expect(products.find((product) => product.id === 'incomplete')).toMatchObject({ available: false, availabilityStatus: 'deshabilitado', hasCompleteRecipe: false })
  })

  it('archiva un producto sin borrar su fila histórica y lo excluye del catálogo activo', async () => {
    const { cookie, csrfToken } = await setup()
    const archived = await fetch(`${baseUrl}/api/catalog/products/burger`, { method: 'DELETE', headers: { cookie, 'x-csrf-token': csrfToken } })
    expect(archived.status).toBe(200)
    expect((await archived.json()).product).toMatchObject({ id: 'burger', archived: true })
    expect(database.prepare('SELECT archived FROM products WHERE id = ?').get('burger').archived).toBe(1)
    const listed = await fetch(`${baseUrl}/api/catalog/products`, { headers: { cookie } })
    expect((await listed.json()).products).toEqual([])
  })

  it('rechaza el archivado sin una sesión autorizada', async () => {
    await setup()
    const response = await fetch(`${baseUrl}/api/catalog/products/burger`, { method: 'DELETE' })
    expect(response.status).toBe(401)
  })
})
