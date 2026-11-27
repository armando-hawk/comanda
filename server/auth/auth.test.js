import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { createAuthRouter } from '../routes/auth.js'

describe('autenticación y roles', () => {
  let database
  let server
  let baseUrl

  afterEach(async () => { if (server) await new Promise((resolve) => server.close(resolve)); database?.close() })

  async function setup(options = {}) {
    database = openDatabase(':memory:'); migrateDatabase(database)
    const app = createApp({ database, config: { sessionSecret: 'test-secret', nodeEnv: 'test' }, routes: [{ path: '/api/auth', router: createAuthRouter(database, options) }] })
    server = app.listen(0); await new Promise((resolve) => server.once('listening', resolve)); baseUrl = `http://127.0.0.1:${server.address().port}`
  }

  it('permite bootstrap único, login, sesión y logout', async () => {
    await setup()
    const bootstrap = await fetch(`${baseUrl}/api/auth/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Admin', email: 'admin@test.local', password: 'una-clave-segura-123' }) })
    expect(bootstrap.status).toBe(201)
    expect(database.prepare('SELECT password_hash AS passwordHash FROM users LIMIT 1').get().passwordHash).toMatch(/^\$argon2id\$/)
    const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@test.local', password: 'una-clave-segura-123' }) })
    expect(login.status).toBe(200)
    const cookie = login.headers.get('set-cookie')
    expect(cookie).toContain('connect.sid=')
    expect(cookie.toLowerCase()).toContain('httponly')
    expect(cookie.toLowerCase()).toContain('samesite=lax')
    const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } })
    expect((await me.json()).user.role).toBe('administrador')
    const csrf = await fetch(`${baseUrl}/api/auth/csrf`, { headers: { cookie } })
    const csrfToken = (await csrf.json()).csrfToken
    const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken } })
    expect(logout.status).toBe(204)
  })

  it('limita intentos fallidos por origen sin bloquear permanentemente', async () => {
    await setup({ loginRateLimit: { maxAttempts: 2, windowMs: 60_000 } })
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@test.local', password: 'Clave-equivocada-2026!' }) })
      expect(response.status).toBe(401)
    }
    const limited = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@test.local', password: 'Clave-equivocada-2026!' }) })
    expect(limited.status).toBe(429)
    expect(await limited.json()).toEqual({ error: { code: 'AUTH_RATE_LIMITED', message: 'Demasiados intentos. Intenta de nuevo más tarde.', details: undefined } })
  })
})
