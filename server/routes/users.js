import crypto from 'node:crypto'
import { Router } from 'express'
import { requireAuth, requireCsrf, requireRole } from '../auth/middleware.js'
import { assertValidPassword, hashPassword } from '../services/passwordService.js'
import { AppError } from '../errors.js'

export function createUsersRouter(database) {
  const router = Router()
  router.get('/', requireRole('administrador'), (_request, response) => response.json({ users: database.prepare('SELECT users.id, users.name, users.email, users.role_id AS role, users.active, users.created_at AS createdAt FROM users ORDER BY users.created_at DESC').all() }))
  router.post('/', requireAuth, requireRole('administrador'), requireCsrf, async (request, response, next) => {
    try {
      const { name, email, password, role } = request.body || {}
      if (!name?.trim() || !email?.trim() || !['administrador', 'cajero', 'cocina'].includes(role)) throw new AppError(400, 'Completa nombre, correo, rol y una contraseña de al menos 12 caracteres.', 'VALIDATION_ERROR')
      try { assertValidPassword(password) } catch (error) { throw new AppError(400, error.message, 'VALIDATION_ERROR') }
      const timestamp = new Date().toISOString(); const id = crypto.randomUUID()
      database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, name.trim(), email.trim(), await hashPassword(password), role, timestamp, timestamp)
      response.status(201).json({ user: { id, name: name.trim(), email: email.trim(), role } })
    } catch (error) { next(error) }
  })
  router.delete('/:id', requireAuth, requireRole('administrador'), requireCsrf, (request, response, next) => {
    try {
      const target = database.prepare('SELECT id, name, email, role_id AS role, active FROM users WHERE id = ?').get(request.params.id)
      if (!target || !target.active) throw new AppError(404, 'El usuario no existe o ya está desactivado.', 'USER_NOT_FOUND')
      if (target.id === request.session.user.id) throw new AppError(409, 'No puedes desactivar tu propia cuenta.', 'USER_SELF_DEACTIVATION')
      if (target.role === 'administrador' && database.prepare("SELECT COUNT(*) AS count FROM users WHERE role_id = 'administrador' AND active = 1").get().count <= 1) throw new AppError(409, 'Debe permanecer al menos un administrador activo.', 'LAST_ADMIN')
      const timestamp = new Date().toISOString()
      database.exec('BEGIN IMMEDIATE')
      try {
        database.prepare('UPDATE users SET active = 0, updated_at = ? WHERE id = ? AND active = 1').run(timestamp, target.id)
        database.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.id)
        database.exec('COMMIT')
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
      response.json({ user: { ...target, active: false } })
    } catch (error) { next(error) }
  })
  return router
}
