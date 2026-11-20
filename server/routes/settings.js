import { Router } from 'express'
import { requireCsrf, requireRole } from '../auth/middleware.js'
import { AppError } from '../errors.js'

export function createSettingsRouter(database) {
  const router = Router()
  router.get('/', requireRole('administrador', 'cajero', 'cocina'), (_request, response) => response.json({ settings: database.prepare('SELECT payment_policy AS paymentPolicy, kitchen_capacity AS kitchenCapacity, banner FROM restaurant_settings WHERE id = 1').get() }))
  router.put('/', requireRole('administrador'), requireCsrf, (request, response, next) => { try { const { paymentPolicy, kitchenCapacity, banner } = request.body || {}; if (!['before_preparation', 'after_preparation'].includes(paymentPolicy) || !Number.isInteger(kitchenCapacity) || kitchenCapacity < 1) throw new AppError(400, 'La política de pago y la capacidad deben ser válidas.', 'VALIDATION_ERROR'); database.prepare('UPDATE restaurant_settings SET payment_policy = ?, kitchen_capacity = ?, banner = ?, updated_at = ? WHERE id = 1').run(paymentPolicy, kitchenCapacity, String(banner || 'turno'), new Date().toISOString()); response.json({ ok: true }) } catch (error) { next(error) } })
  return router
}
