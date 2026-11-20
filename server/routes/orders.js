import { Router } from 'express'
import { requireCsrf, requireRole } from '../auth/middleware.js'
import { createOrder, registerPayment, confirmOrder, closeOrder } from '../services/orderService.js'

export function createOrdersRouter(database) {
  const router = Router()
  router.get('/', requireRole('administrador', 'cajero', 'cocina'), (_request, response) => { const orders = database.prepare('SELECT id, number, cashier_id AS cashierId, payment_policy AS paymentPolicy, status, payment_status AS paymentStatus, subtotal_minor AS subtotalMinor, discount_minor AS discountMinor, total_minor AS totalMinor, notes, created_at AS createdAt, confirmed_at AS confirmedAt, kitchen_entry_at AS kitchenEntryAt, consumption_applied AS consumptionApplied FROM orders ORDER BY created_at DESC').all(); const items = database.prepare('SELECT order_id AS orderId, product_id AS productId, product_name AS name, quantity, unit_price_minor AS priceMinor FROM order_items').all(); orders.forEach((order) => { order.items = items.filter((item) => item.orderId === order.id).map((item) => ({ ...item, price: item.priceMinor / 100 })) }); response.json({ orders }) })
  router.post('/', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { response.status(201).json({ order: createOrder(database, request.body, request.session.user) }) } catch (error) { next(error) } })
  router.post('/:id/payment', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { response.json(registerPayment(database, request.params.id, request.body || {}, request.session.user)) } catch (error) { next(error) } })
  router.post('/:id/confirm', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { response.json({ order: confirmOrder(database, request.params.id, request.session.user) }) } catch (error) { next(error) } })
  router.post('/:id/close', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { response.json({ order: closeOrder(database, request.params.id, request.session.user) }) } catch (error) { next(error) } })
  return router
}
