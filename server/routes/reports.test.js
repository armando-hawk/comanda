import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { hashPassword } from '../auth/passwords.js'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { createAuthRouter } from './auth.js'
import { createReportsRouter } from './reports.js'
import { buildDatabaseReportData } from '../services/reportPdf.js'

describe('exportación PDF de datos', () => {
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
    const app = createApp({ database, config: { sessionSecret: 'test-secret', nodeEnv: 'test' }, routes: [{ path: '/api/auth', router: createAuthRouter(database) }, { path: '/api/reports', router: createReportsRouter(database) }] })
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
    await fetch(`${baseUrl}/api/auth/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Admin', email: 'admin@test.local', password: 'una-clave-segura-123' }) })
  }

  async function login(email, password) {
    const response = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) })
    return response.headers.get('set-cookie')
  }

  function insertUser(id, name, email, role) {
    const now = new Date().toISOString()
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, name, email, hashPassword('una-clave-segura-123'), role, now, now)
  }

  it('permite al administrador descargar un PDF generado con registros SQLite y no cambia la base', async () => {
    await setup()
    const now = new Date().toISOString()
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, quantity_precision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('flour', 'Harina real', 'Ingrediente', 'g', 100, 2, now, now)
    database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('movement', 'flour', 'entrada', 2, 'kg', 'Carga real', now)
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, count_label_singular, count_label_plural, purchase_presentation_name, purchase_presentation_quantity, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run('slices', 'Queso rebanado', 'Ingrediente', 'pza', 2, 'rebanada', 'rebanadas', 'Paquete', 20, now, now)
    database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, purchase_presentation_name, purchase_presentation_quantity, purchase_presentation_units, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run('slice-movement', 'slices', 'entrada', 60, 'pza', 'Compra semanal', 'Paquete', 20, 3, now)
    const before = database.prepare('SELECT COUNT(*) AS count FROM inventory_movements').get().count
    const cookie = await login('admin@test.local', 'una-clave-segura-123')

    const response = await fetch(`${baseUrl}/api/reports/database.pdf`, { headers: { cookie } })
    const bytes = Buffer.from(await response.arrayBuffer())

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/pdf')
    expect(response.headers.get('content-disposition')).toMatch(/attachment; filename="comanda-reporte-datos-\d{4}-\d{2}-\d{2}\.pdf"/)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
    expect(bytes.length).toBeGreaterThan(500)
    expect(database.prepare('SELECT COUNT(*) AS count FROM inventory_movements').get().count).toBe(before)

    const report = buildDatabaseReportData(database)
    expect(report.inventory).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Harina real', currentStock: 2000, baseUnit: 'g' })]))
    expect(report.inventory).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Queso rebanado', currentStock: 60, countLabelPlural: 'rebanadas', purchasePresentation: { name: 'Paquete', quantity: 20 } })]))
    expect(report.movements).toEqual(expect.arrayContaining([expect.objectContaining({ itemName: 'Queso rebanado', purchasePresentationName: 'Paquete', purchasePresentationUnits: 3 })]))
    expect(Object.keys(report).sort()).toEqual(['catalog', 'inventory', 'movements', 'orders', 'payments', 'recipes', 'shifts', 'summary', 'users'])
    expect(report.users[0]).not.toHaveProperty('email')
    expect(JSON.stringify(report)).not.toContain('password_hash')
    expect(JSON.stringify(report)).not.toContain('csrf')
  })

  it('devuelve tablas vacías en un PDF válido sin inventar registros', async () => {
    await setup()
    const cookie = await login('admin@test.local', 'una-clave-segura-123')
    const response = await fetch(`${baseUrl}/api/reports/database.pdf`, { headers: { cookie } })
    const bytes = Buffer.from(await response.arrayBuffer())
    const report = buildDatabaseReportData(database)

    expect(response.status).toBe(200)
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
    expect(report.catalog).toHaveLength(0)
    expect(report.inventory).toHaveLength(0)
    expect(report.orders).toHaveLength(0)
    expect(report.payments).toHaveLength(0)
    expect(report.shifts).toHaveLength(0)
    expect(report.movements).toHaveLength(0)
  })

  it.each([
    ['cajero', 403],
    ['cocina', 403],
  ])('rechaza la exportación al rol %s', async (role, expectedStatus) => {
    await setup()
    insertUser(role, role, `${role}@test.local`, role)
    const cookie = await login(`${role}@test.local`, 'una-clave-segura-123')
    const response = await fetch(`${baseUrl}/api/reports/database.pdf`, { headers: { cookie } })
    expect(response.status).toBe(expectedStatus)
    expect((await response.json()).error.code).toBe('FORBIDDEN')
  })

  it('rechaza una sesión anónima y mantiene Express disponible cuando una consulta falla', async () => {
    await setup()
    const anonymous = await fetch(`${baseUrl}/api/reports/database.pdf`)
    expect(anonymous.status).toBe(401)
    expect((await anonymous.json()).error.code).toBe('AUTH_REQUIRED')

    const now = new Date().toISOString()
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, quantity_precision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('broken', 'Unidad inválida', 'Ingrediente', 'unidad-invalida', 0, 2, now, now)
    database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('broken-movement', 'broken', 'entrada', 1, 'g', 'Dato inconsistente', now)
    const cookie = await login('admin@test.local', 'una-clave-segura-123')
    const failed = await fetch(`${baseUrl}/api/reports/database.pdf`, { headers: { cookie } })
    const health = await fetch(`${baseUrl}/api/health`)

    expect(failed.status).toBe(409)
    expect((await failed.json()).error.code).toBe('INVENTORY_UNIT_INVALID')
    expect(health.status).toBe(200)
    expect((await health.json()).ok).toBe(true)
  })

  it('genera varias páginas para un conjunto grande sin guardar un archivo en el servidor', async () => {
    await setup()
    const now = new Date().toISOString()
    const insert = database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, quantity_precision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    for (let index = 0; index < 180; index += 1) insert.run(`item-${index}`, `Artículo ${index}`, 'Ingrediente', 'g', 0, 2, now, now)
    const cookie = await login('admin@test.local', 'una-clave-segura-123')
    const response = await fetch(`${baseUrl}/api/reports/database.pdf`, { headers: { cookie } })
    const bytes = Buffer.from(await response.arrayBuffer())

    expect(response.status).toBe(200)
    expect(bytes.toString('latin1')).toContain('/Type /Pages')
    expect((bytes.toString('latin1').match(/\/Type \/Page(?:\s|\/)/g) || []).length).toBeGreaterThan(1)
  })
})
