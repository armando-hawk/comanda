import crypto from 'node:crypto'
import { Router } from 'express'
import { AppError } from '../errors.js'
import { hashPassword, verifyPassword } from '../auth/passwords.js'
import { requireCsrf } from '../auth/middleware.js'

function serializeUser(user) { return { id: user.id, name: user.name, email: user.email, role: user.role_id } }

export function createAuthRouter(database) {
  const router = Router()
  router.get('/csrf', (request, response) => { if (!request.session.csrfToken) request.session.csrfToken = crypto.randomBytes(24).toString('hex'); response.json({ csrfToken: request.session.csrfToken }) })
  router.get('/me', (request, response) => response.json({ user: request.session.user || null }))
  router.post('/bootstrap', (request, response, next) => {
    try {
      if (database.prepare('SELECT id FROM users LIMIT 1').get()) throw new AppError(409, 'La administración inicial ya fue configurada.', 'BOOTSTRAP_CLOSED')
      const { name, email, password } = request.body || {}
      if (!name?.trim() || !email?.trim() || typeof password !== 'string' || password.length < 12) throw new AppError(400, 'Nombre, correo y una contraseña de al menos 12 caracteres son obligatorios.', 'VALIDATION_ERROR')
      const id = crypto.randomUUID(); const timestamp = new Date().toISOString()
      const roleInsert = database.prepare('INSERT OR IGNORE INTO roles (id, name) VALUES (?, ?)')
      roleInsert.run('administrador', 'Administrador'); roleInsert.run('cajero', 'Cajero'); roleInsert.run('cocina', 'Cocina')
      database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, name.trim(), email.trim(), hashPassword(password), 'administrador', timestamp, timestamp)
      response.status(201).json({ user: { id, name: name.trim(), email: email.trim(), role: 'administrador' } })
    } catch (error) { next(error) }
  })
  router.post('/login', (request, response, next) => {
    try {
      const { email, password } = request.body || {}
      const user = database.prepare('SELECT users.*, roles.name AS role_name FROM users JOIN roles ON roles.id = users.role_id WHERE users.email = ? AND users.active = 1').get(email?.trim() || '')
      if (!user || typeof password !== 'string' || !verifyPassword(password, user.password_hash)) throw new AppError(401, 'Correo o contraseña incorrectos.', 'INVALID_CREDENTIALS')
      request.session.regenerate((regenerateError) => {
        if (regenerateError) return next(regenerateError)
        request.session.user = { id: user.id, name: user.name, email: user.email, role: user.role_id }
        request.session.csrfToken = crypto.randomBytes(24).toString('hex')
        request.session.save((saveError) => { if (saveError) return next(saveError); response.json({ user: request.session.user }) })
      })
    } catch (error) { next(error) }
  })
  router.post('/logout', requireCsrf, (request, response, next) => request.session.destroy((error) => error ? next(error) : response.status(204).end()))
  return router
}
