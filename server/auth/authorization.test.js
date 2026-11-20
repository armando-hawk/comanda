import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { createAuthRouter } from '../routes/auth.js'
import { createUsersRouter } from '../routes/users.js'

describe('autorización server-side', () => {
  let database; let server; let baseUrl
  afterEach(async () => { if (server) await new Promise((resolve) => server.close(resolve)); database?.close() })
  async function setup() {
    database = openDatabase(':memory:'); migrateDatabase(database)
    const app = createApp({ database, config: { sessionSecret: 'test-secret', nodeEnv: 'test' }, routes: [{ path: '/api/auth', router: createAuthRouter(database) }, { path: '/api/users', router: createUsersRouter(database) }] })
    server = app.listen(0); await new Promise((resolve) => server.once('listening', resolve)); baseUrl = `http://127.0.0.1:${server.address().port}`
  }
  it('rechaza leer usuarios sin administrador autenticado y exige CSRF para mutar', async () => {
    await setup()
    expect((await fetch(`${baseUrl}/api/users`)).status).toBe(401)
    await fetch(`${baseUrl}/api/auth/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Admin', email: 'admin@test.local', password: 'una-clave-segura-123' }) })
    const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@test.local', password: 'una-clave-segura-123' }) })
    const cookie = login.headers.get('set-cookie')
    const csrf = await fetch(`${baseUrl}/api/auth/csrf`, { headers: { cookie } })
    const csrfToken = (await csrf.json()).csrfToken
    expect((await fetch(`${baseUrl}/api/users`, { headers: { cookie } })).status).toBe(200)
    const withoutCsrf = await fetch(`${baseUrl}/api/users`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Cajero', email: 'cash@test.local', password: 'otra-clave-segura-123', role: 'cajero' }) })
    expect(withoutCsrf.status).toBe(403)
    const created = await fetch(`${baseUrl}/api/users`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Cajero', email: 'cash@test.local', password: 'otra-clave-segura-123', role: 'cajero' }) })
    expect(created.status).toBe(201)
  })
})
