import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { migrateDatabase } from '../db/migrate.js'
import { openDatabase } from '../db/connection.js'
import { createAuthRouter } from './auth.js'
import { createUsersRouter } from './users.js'

describe('creación de usuarios', () => {
  let database
  let server
  let baseUrl

  afterEach(async () => { if (server) await new Promise((resolve) => server.close(resolve)); database?.close() })

  async function setup() {
    database = openDatabase(':memory:')
    migrateDatabase(database)
    const app = createApp({ database, config: { sessionSecret: 'test-secret', nodeEnv: 'test' }, routes: [{ path: '/api/auth', router: createAuthRouter(database) }, { path: '/api/users', router: createUsersRouter(database) }] })
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
  }

  it('guarda nuevos usuarios con Argon2id y no devuelve la credencial', async () => {
    await setup()
    await fetch(`${baseUrl}/api/auth/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Admin', email: 'admin@test.local', password: 'Clave-admin-2026!' }) })
    const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@test.local', password: 'Clave-admin-2026!' }) })
    const cookie = login.headers.get('set-cookie')
    const csrf = await fetch(`${baseUrl}/api/auth/csrf`, { headers: { cookie } })
    const csrfToken = (await csrf.json()).csrfToken
    const response = await fetch(`${baseUrl}/api/users`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Cajero', email: 'cash@test.local', password: 'Clave-cajero-2026!', role: 'cajero' }) })
    const body = await response.json()
    const row = database.prepare('SELECT password_hash AS passwordHash FROM users WHERE email = ?').get('cash@test.local')

    expect(response.status).toBe(201)
    expect(body.user).not.toHaveProperty('password')
    expect(row.passwordHash).toMatch(/^\$argon2id\$/)
  })

  it('rechaza contraseñas que superan el límite sin truncarlas', async () => {
    await setup()
    await fetch(`${baseUrl}/api/auth/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Admin', email: 'admin@test.local', password: 'Clave-admin-2026!' }) })
    const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@test.local', password: 'Clave-admin-2026!' }) })
    const cookie = login.headers.get('set-cookie')
    const csrf = await fetch(`${baseUrl}/api/auth/csrf`, { headers: { cookie } })
    const csrfToken = (await csrf.json()).csrfToken
    const response = await fetch(`${baseUrl}/api/users`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Cajero', email: 'cash@test.local', password: 'a'.repeat(1025), role: 'cajero' }) })

    expect(response.status).toBe(400)
    expect(database.prepare('SELECT COUNT(*) AS count FROM users WHERE email = ?').get('cash@test.local').count).toBe(0)
  })
})
