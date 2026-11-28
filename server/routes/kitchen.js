import { Router } from 'express'
import { requireCsrf, requireRole } from '../auth/middleware.js'
import { getKitchenQueue, reopenOrder, startOrder, transitionOrder } from '../services/kitchenService.js'

export function createKitchenRouter(database) {
  const router = Router()
  // Cocina sólo puede consultar y cambiar los estados permitidos por su rol.
  router.get('/queue', requireRole('administrador', 'cocina'), (_request, response) => response.json({ queue: getKitchenQueue(database) }))
  router.post('/orders/:id/start', requireRole('administrador', 'cocina'), requireCsrf, (request, response, next) => { try { response.json({ order: startOrder(database, request.params.id, request.session.user) }) } catch (error) { next(error) } })
  router.post('/orders/:id/status', requireRole('administrador', 'cocina'), requireCsrf, (request, response, next) => { try { response.json({ order: transitionOrder(database, request.params.id, request.body?.status, request.session.user) }) } catch (error) { next(error) } })
  router.post('/orders/:id/reopen', requireRole('administrador'), requireCsrf, (request, response, next) => { try { response.json({ order: reopenOrder(database, request.params.id, request.session.user) }) } catch (error) { next(error) } })
  return router
}
