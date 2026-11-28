import crypto from 'node:crypto'
import { Router } from 'express'
import { AppError } from '../errors.js'
import { requireCsrf } from '../auth/middleware.js'
import { assertValidPassword, PASSWORD_MAX_LENGTH, hashPassword, upgradeLegacyPassword, verifyPassword } from '../services/passwordService.js'

function serializeUser(user) { return { id: user.id, name: user.name, email: user.email, role: user.role_id } }

function validateCredentialForWrite(password) {
  try { assertValidPassword(password) } catch (error) { throw new AppError(400, error.message, 'VALIDATION_ERROR') }
}

function createLoginLimiter({ windowMs = 60_000, maxAttempts = 10 } = {}) {
  // Limita intentos por IP en memoria para frenar ataques repetidos sin persistir secretos.
  const attempts = new Map()
  return {
    allow(key) {
      const now = Date.now()
      for (const [entryKey, entry] of attempts) if (entry.resetAt <= now) attempts.delete(entryKey)
      const current = attempts.get(key)
      if (!current || current.resetAt <= now) { attempts.set(key, { count: 1, resetAt: now + windowMs }); return true }
      if (current.count >= maxAttempts) return false
      current.count += 1
      return true
    },
    clear(key) { attempts.delete(key) },
  }
}

export function createAuthRouter(database, { loginRateLimit } = {}) {
  // Estas rutas gestionan el ciclo completo: CSRF, inicio, migración de hash y cierre de sesión.
  const router = Router()
  const limiter = createLoginLimiter(loginRateLimit)
  router.get('/csrf', (request, response) => { if (!request.session.csrfToken) request.session.csrfToken = crypto.randomBytes(24).toString('hex'); response.json({ csrfToken: request.session.csrfToken }) })
  router.get('/me', (request, response) => response.json({ user: request.session.user || null }))
  router.post('/bootstrap', async (request, response, next) => {
    try {
      if (database.prepare('SELECT id FROM users LIMIT 1').get()) throw new AppError(409, 'La administración inicial ya fue configurada.', 'BOOTSTRAP_CLOSED')
      const { name, email, password } = request.body || {}
      if (!name?.trim() || !email?.trim()) throw new AppError(400, 'Nombre, correo y una contraseña de al menos 12 caracteres son obligatorios.', 'VALIDATION_ERROR')
      validateCredentialForWrite(password)
      const id = crypto.randomUUID(); const timestamp = new Date().toISOString()
      const roleInsert = database.prepare('INSERT OR IGNORE INTO roles (id, name) VALUES (?, ?)')
      roleInsert.run('administrador', 'Administrador'); roleInsert.run('cajero', 'Cajero'); roleInsert.run('cocina', 'Cocina')
      database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, name.trim(), email.trim(), await hashPassword(password), 'administrador', timestamp, timestamp)
      response.status(201).json({ user: { id, name: name.trim(), email: email.trim(), role: 'administrador' } })
    } catch (error) { next(error) }
  })
  router.post('/login', async (request, response, next) => {
    try {
      const { email, password } = request.body || {}
      const limitKey = request.ip
      if (!limiter.allow(limitKey)) throw new AppError(429, 'Demasiados intentos. Intenta de nuevo más tarde.', 'AUTH_RATE_LIMITED')
      const user = database.prepare('SELECT users.*, roles.name AS role_name FROM users JOIN roles ON roles.id = users.role_id WHERE users.email = ? AND users.active = 1').get(email?.trim() || '')
      const verification = user && typeof password === 'string' && password.length <= PASSWORD_MAX_LENGTH
        ? await verifyPassword(password, user.password_hash)
        : { valid: false, format: 'unknown', canUpgrade: false }
      if (!user || !verification.valid) throw new AppError(401, 'Correo o contraseña incorrectos.', 'INVALID_CREDENTIALS')
      limiter.clear(limitKey)
      // La cuenta se migra de bcrypt a Argon2id sólo después de verificar la contraseña.
      if (verification.format === 'bcrypt' && verification.canUpgrade) {
        try { await upgradeLegacyPassword(database, { userId: user.id, currentHash: user.password_hash, password }) } catch (_error) { /* conserva el bcrypt si la actualización no puede completarse */ }
      }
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
