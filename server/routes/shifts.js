import crypto from 'node:crypto'
import { Router } from 'express'
import { requireCsrf, requireRole } from '../auth/middleware.js'
import { AppError } from '../errors.js'

export function createShiftsRouter(database) {
  const router = Router()
  router.get('/', requireRole('administrador'), (_request, response) => response.json({ shifts: database.prepare('SELECT shifts.id, shifts.cashier_id AS cashierId, users.name AS cashierName, shifts.status, shifts.starts_at AS startsAt, shifts.ends_at AS endsAt FROM shifts JOIN users ON users.id = shifts.cashier_id ORDER BY shifts.created_at DESC').all() }))
  router.get('/mine', requireRole('cajero'), (request, response) => response.json({ shift: database.prepare("SELECT id, status, starts_at AS startsAt, ends_at AS endsAt FROM shifts WHERE cashier_id = ? AND status IN ('autorizado', 'activo') ORDER BY created_at DESC LIMIT 1").get(request.session.user.id) || null }))
  router.post('/', requireRole('administrador'), requireCsrf, (request, response, next) => { try { const { cashierId, startsAt = new Date().toISOString() } = request.body || {}; if (!database.prepare("SELECT id FROM users WHERE id = ? AND role_id = 'cajero' AND active = 1").get(cashierId)) throw new AppError(400, 'Selecciona un cajero activo.', 'VALIDATION_ERROR'); const id = crypto.randomUUID(); const timestamp = new Date().toISOString(); database.prepare('INSERT INTO shifts (id, cashier_id, authorized_by, status, starts_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, cashierId, request.session.user.id, 'autorizado', startsAt, timestamp, timestamp); response.status(201).json({ shift: { id, cashierId, status: 'autorizado', startsAt } }) } catch (error) { next(error) } })
  router.post('/:id/activate', requireRole('administrador'), requireCsrf, (request, response, next) => { try { const result = database.prepare("UPDATE shifts SET status = 'activo', updated_at = ? WHERE id = ? AND status = 'autorizado'").run(new Date().toISOString(), request.params.id); if (!result.changes) throw new AppError(409, 'El turno no está disponible para activar.', 'SHIFT_INVALID'); response.json({ ok: true }) } catch (error) { next(error) } })
  router.post('/:id/close', requireRole('administrador'), requireCsrf, (request, response, next) => { try { const result = database.prepare("UPDATE shifts SET status = 'cerrado', ends_at = ?, updated_at = ? WHERE id = ? AND status IN ('autorizado', 'activo')").run(new Date().toISOString(), new Date().toISOString(), request.params.id); if (!result.changes) throw new AppError(409, 'El turno ya está cerrado.', 'SHIFT_INVALID'); response.status(204).end() } catch (error) { next(error) } })
  return router
}
