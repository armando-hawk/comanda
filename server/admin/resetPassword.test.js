import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../db/connection.js'
import { migrateDatabase } from '../db/migrate.js'
import { hashPassword } from '../auth/passwords.js'
import { resetAdministratorPassword } from './resetPassword.js'

describe('recuperación segura del administrador', () => {
  let database

  afterEach(() => database?.close())

  function fixture() {
    database = openDatabase(':memory:')
    migrateDatabase(database)
    const timestamp = new Date().toISOString()
    database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('administrador', 'Administrador')
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('admin', 'Administrador', 'admin@comanda.local', hashPassword('Clave-anterior-2026!'), 'administrador', 1, timestamp, timestamp)
    return database
  }

  it('actualiza sólo el administrador existente y permite verificar la nueva contraseña', () => {
    const db = fixture()
    const result = resetAdministratorPassword(db, { email: 'admin@comanda.local', password: 'Clave-nueva-2026!' })
    const row = db.prepare('SELECT password_hash AS passwordHash, role_id AS role FROM users WHERE id = ?').get('admin')

    expect(result).toEqual({ email: 'admin@comanda.local', userId: 'admin' })
    expect(row.role).toBe('administrador')
    expect(row.passwordHash).not.toBe('Clave-nueva-2026!')
  })

  it('rechaza contraseñas cortas y administradores inexistentes sin insertar usuarios', () => {
    const db = fixture()

    expect(() => resetAdministratorPassword(db, { email: 'admin@comanda.local', password: 'corta' })).toThrow('12 caracteres')
    expect(() => resetAdministratorPassword(db, { email: 'otro@comanda.local', password: 'Clave-nueva-2026!' })).toThrow('No se encontró')
    expect(db.prepare('SELECT COUNT(*) AS count FROM users').get().count).toBe(1)
  })
})
