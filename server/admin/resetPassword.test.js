import { afterEach, describe, expect, it } from 'vitest'
import bcrypt from 'bcryptjs'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { parseNonInteractiveInput, resetAdministratorPassword } from './resetPassword.js'

describe('recuperación segura del administrador', () => {
  let database

  afterEach(() => database?.close())

  it('interpreta las tres líneas del modo no interactivo sin perder la confirmación', () => {
    expect(parseNonInteractiveInput('admin@comanda.local\nNueva-clave-2026!\nNueva-clave-2026!\n')).toEqual({ email: 'admin@comanda.local', password: 'Nueva-clave-2026!', confirmation: 'Nueva-clave-2026!' })
  })

  function fixture() {
    database = openDatabase(':memory:')
    migrateDatabase(database)
    const timestamp = new Date().toISOString()
    database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('administrador', 'Administrador')
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('admin', 'Administrador', 'admin@comanda.local', bcrypt.hashSync('Clave-anterior-2026!', 12), 'administrador', 1, timestamp, timestamp)
    return database
  }

  it('actualiza sólo el administrador existente y permite verificar la nueva contraseña', async () => {
    const db = fixture()
    db.prepare('INSERT INTO sessions (sid, user_id, csrf_token, expires_at, data) VALUES (?, ?, ?, ?, ?)').run('session-admin', 'admin', 'csrf', Date.now() + 100000, '{}')
    const result = await resetAdministratorPassword(db, { email: 'admin@comanda.local', password: 'Clave-nueva-2026!' })
    const row = db.prepare('SELECT password_hash AS passwordHash, role_id AS role FROM users WHERE id = ?').get('admin')

    expect(result).toEqual({ email: 'admin@comanda.local', userId: 'admin' })
    expect(row.role).toBe('administrador')
    expect(row.passwordHash).toMatch(/^\$argon2id\$/)
    expect(db.prepare('SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?').get('admin').count).toBe(0)
  })

  it('rechaza contraseñas cortas y administradores inexistentes sin insertar usuarios', async () => {
    const db = fixture()

    await expect(resetAdministratorPassword(db, { email: 'admin@comanda.local', password: 'corta' })).rejects.toThrow('12 caracteres')
    await expect(resetAdministratorPassword(db, { email: 'otro@comanda.local', password: 'Clave-nueva-2026!' })).rejects.toThrow('No se encontró')
    expect(db.prepare('SELECT COUNT(*) AS count FROM users').get().count).toBe(1)
  })
})
