import bcrypt from 'bcryptjs'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { migrateDatabase } from '../db/migrate.js'
import { openDatabase } from '../db/connection.js'
import { hashPassword, upgradeLegacyPassword } from '../services/passwordService.js'
import { createAuthRouter } from '../routes/auth.js'

describe('migración progresiva de credenciales', () => {
  let database
  let server
  let baseUrl

  afterEach(async () => { if (server) await new Promise((resolve) => server.close(resolve)); database?.close() })

  async function setup({ password = 'Clave-legada-2026!', active = 1, hash = null } = {}) {
    database = openDatabase(':memory:')
    migrateDatabase(database)
    const timestamp = new Date().toISOString()
    database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('administrador', 'Administrador')
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('legacy', 'Administrador', 'legacy@test.local', hash || bcrypt.hashSync(password, 12), 'administrador', active, timestamp, timestamp)
    const app = createApp({ database, config: { sessionSecret: 'test-secret', nodeEnv: 'test' }, routes: [{ path: '/api/auth', router: createAuthRouter(database) }] })
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
  }

  async function login(password) {
    return fetch(`${baseUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'legacy@test.local', password }) })
  }

  it('actualiza un bcrypt válido a Argon2id y permite el siguiente login', async () => {
    await setup()
    const legacy = database.prepare('SELECT password_hash AS passwordHash FROM users WHERE id = ?').get('legacy').passwordHash

    expect((await login('Clave-legada-2026!')).status).toBe(200)
    const upgraded = database.prepare('SELECT password_hash AS passwordHash FROM users WHERE id = ?').get('legacy').passwordHash
    expect(upgraded).toMatch(/^\$argon2id\$/)
    expect(upgraded).not.toBe(legacy)
    expect((await login('Clave-legada-2026!')).status).toBe(200)
  })

  it('no cambia el hash después de un intento incorrecto o de un usuario inactivo', async () => {
    await setup()
    const before = database.prepare('SELECT password_hash AS passwordHash FROM users WHERE id = ?').get('legacy').passwordHash
    expect((await login('Clave-equivocada-2026!')).status).toBe(401)
    expect(database.prepare('SELECT password_hash AS passwordHash FROM users WHERE id = ?').get('legacy').passwordHash).toBe(before)

    database.prepare('UPDATE users SET active = 0 WHERE id = ?').run('legacy')
    expect((await login('Clave-legada-2026!')).status).toBe(401)
    expect(database.prepare('SELECT password_hash AS passwordHash FROM users WHERE id = ?').get('legacy').passwordHash).toBe(before)
  })

  it('mantiene un bcrypt largo sin migrarlo a una contraseña de significado distinto', async () => {
    const password = `${'a'.repeat(72)}-sufijo-no-efectivo`
    await setup({ password })
    expect((await login(password)).status).toBe(200)
    expect(database.prepare('SELECT password_hash AS passwordHash FROM users WHERE id = ?').get('legacy').passwordHash).toMatch(/^\$2[aby]\$/)
  })

  it('deja intacto un hash nuevo cuando una migración concurrente ya lo reemplazó', async () => {
    await setup()
    const legacy = database.prepare('SELECT password_hash AS passwordHash FROM users WHERE id = ?').get('legacy').passwordHash
    const newer = await hashPassword('Clave-nueva-2026!')
    database.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newer, 'legacy')

    expect(await upgradeLegacyPassword(database, { userId: 'legacy', currentHash: legacy, password: 'Clave-legada-2026!' })).toBe(false)
    expect(database.prepare('SELECT password_hash AS passwordHash FROM users WHERE id = ?').get('legacy').passwordHash).toBe(newer)
  })

  it('responde de forma genérica ante un hash malformado y mantiene disponible el proceso', async () => {
    await setup({ hash: '$argon2id$malformado' })
    const response = await login('Clave-legada-2026!')
    expect(response.status).toBe(401)
    expect((await fetch(`${baseUrl}/api/health`)).status).toBe(200)
    expect(await response.json()).toEqual({ error: { code: 'INVALID_CREDENTIALS', message: 'Correo o contraseña incorrectos.' } })
  })
})
