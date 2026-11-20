import crypto from 'node:crypto'
import { Router } from 'express'
import { requireAuth, requireCsrf, requireRole } from '../auth/middleware.js'
import { hashPassword } from '../auth/passwords.js'
import { AppError } from '../errors.js'

export function createUsersRouter(database) {
  const router = Router()
  router.get('/', requireRole('administrador'), (_request, response) => response.json({ users: database.prepare('SELECT users.id, users.name, users.email, users.role_id AS role, users.active, users.created_at AS createdAt FROM users ORDER BY users.created_at DESC').all() }))
  router.post('/', requireAuth, requireRole('administrador'), requireCsrf, (request, response, next) => {
    try {
      const { name, email, password, role } = request.body || {}
      if (!name?.trim() || !email?.trim() || !['administrador', 'cajero', 'cocina'].includes(role) || typeof password !== 'string' || password.length < 12) throw new AppError(400, 'Completa nombre, correo, rol y una contraseña de al menos 12 caracteres.', 'VALIDATION_ERROR')
      const timestamp = new Date().toISOString(); const id = crypto.randomUUID()
      database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, name.trim(), email.trim(), hashPassword(password), role, timestamp, timestamp)
      response.status(201).json({ user: { id, name: name.trim(), email: email.trim(), role } })
    } catch (error) { next(error) }
  })
  return router
}
