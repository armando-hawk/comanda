import { Router } from 'express'
import { requireCsrf, requireRole } from '../auth/middleware.js'
import { cancelOrder, closeOrder, confirmOrder, createOrder, getOrderDetails, modifyOrder, registerPayment } from '../services/orderService.js'
import { expireInventoryLots } from '../services/expirationService.js'

export function createOrdersRouter(database) {
  const router = Router()
  // Las mutaciones de pedidos quedan protegidas por rol y CSRF; el servicio conserva las transacciones.
  router.get('/', requireRole('administrador', 'cajero', 'cocina'), (_request, response) => {
    const orders = database.prepare(`SELECT orders.id, orders.number, orders.cashier_id AS cashierId, orders.payment_policy AS paymentPolicy,
      CASE WHEN order_cancellations.order_id IS NULL THEN orders.status ELSE 'cancelado' END AS status,
      orders.payment_status AS paymentStatus, orders.subtotal_minor AS subtotalMinor, orders.discount_minor AS discountMinor, orders.discount_percent AS discountPercent,
      orders.total_minor AS totalMinor, orders.notes, orders.created_at AS createdAt, orders.confirmed_at AS confirmedAt,
      orders.kitchen_entry_at AS kitchenEntryAt, orders.requeued_at AS requeuedAt, orders.consumption_applied AS consumptionApplied,
      order_cancellations.reason AS cancellationReason, order_cancellations.cancelled_at AS cancelledAt,
      COALESCE(order_cancellations.inventory_restored, 0) AS inventoryRestored,
      (SELECT COUNT(*) FROM order_amendments WHERE order_amendments.order_id = orders.id) AS amendmentCount
      FROM orders LEFT JOIN order_cancellations ON order_cancellations.order_id = orders.id ORDER BY orders.created_at DESC`).all()
    const items = database.prepare('SELECT order_id AS orderId, product_id AS productId, product_name AS name, quantity, unit_price_minor AS priceMinor FROM order_items WHERE active = 1').all()
    orders.forEach((order) => { order.inventoryRestored = Boolean(order.inventoryRestored); order.items = items.filter((item) => item.orderId === order.id).map((item) => ({ ...item, price: item.priceMinor / 100 })); order.requirements = getOrderDetails(database, order.id)?.requirements || [] })
    response.json({ orders })
  })
  router.post('/', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { expireInventoryLots(database); response.status(201).json({ order: createOrder(database, request.body, request.session.user) }) } catch (error) { next(error) } })
  router.post('/:id/payment', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { response.json(registerPayment(database, request.params.id, request.body || {}, request.session.user)) } catch (error) { next(error) } })
  router.post('/:id/confirm', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { expireInventoryLots(database); response.json({ order: confirmOrder(database, request.params.id, request.session.user) }) } catch (error) { next(error) } })
  router.post('/:id/close', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { response.json({ order: closeOrder(database, request.params.id, request.session.user) }) } catch (error) { next(error) } })
  router.put('/:id', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { response.json({ order: modifyOrder(database, request.params.id, request.body || {}, request.session.user) }) } catch (error) { next(error) } })
  router.post('/:id/cancel', requireRole('administrador', 'cajero'), requireCsrf, (request, response, next) => { try { response.json({ order: cancelOrder(database, request.params.id, request.body || {}, request.session.user) }) } catch (error) { next(error) } })
  return router
}
