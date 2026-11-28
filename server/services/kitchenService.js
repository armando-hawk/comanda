import crypto from 'node:crypto'
import { AppError } from '../errors.js'

function transaction(database, callback) { database.exec('BEGIN IMMEDIATE'); try { const result = callback(); database.exec('COMMIT'); return result } catch (error) { database.exec('ROLLBACK'); throw error } }

export function getKitchenQueue(database) {
  // La cola se separa por estado para que cocina vea primero el trabajo pendiente y activo.
  const orderColumns = 'id, number, cashier_id AS cashierId, shift_id AS shiftId, payment_policy AS paymentPolicy, status, payment_status AS paymentStatus, subtotal_minor AS subtotalMinor, discount_minor AS discountMinor, discount_percent AS discountPercent, total_minor AS totalMinor, notes, confirmed_at AS confirmedAt, kitchen_entry_at AS kitchenEntryAt, requeued_at AS requeuedAt, consumption_applied AS consumptionApplied, created_at AS createdAt, updated_at AS updatedAt'
  const notCancelled = 'NOT EXISTS (SELECT 1 FROM order_cancellations WHERE order_cancellations.order_id = orders.id)'
  const active = database.prepare(`SELECT ${orderColumns} FROM orders WHERE status = 'en_preparacion' AND ${notCancelled} ORDER BY COALESCE(requeued_at, kitchen_entry_at, confirmed_at, created_at) ASC`).all()
  const pending = database.prepare(`SELECT ${orderColumns} FROM orders WHERE status = 'pendiente' AND ${notCancelled} ORDER BY COALESCE(requeued_at, kitchen_entry_at, confirmed_at, created_at) ASC`).all()
  const completed = database.prepare(`SELECT ${orderColumns} FROM orders WHERE status IN ('listo', 'cerrado') AND ${notCancelled} ORDER BY updated_at DESC LIMIT 20`).all()
  const items = database.prepare('SELECT order_id AS orderId, product_id AS productId, product_name AS name, quantity, unit_price_minor AS priceMinor FROM order_items WHERE active = 1').all()
  const addItems = (orders) => orders.map((order) => ({ ...order, items: items.filter((item) => item.orderId === order.id).map((item) => ({ ...item, price: item.priceMinor / 100 })) }))
  return { active: addItems(active), pending: addItems(pending), completed: addItems(completed) }
}

export function startOrder(database, orderId, user) {
  // Iniciar una orden registra el cambio de estado y respeta la capacidad configurada.
  return transaction(database, () => {
    const settings = database.prepare('SELECT kitchen_capacity AS capacity FROM restaurant_settings WHERE id = 1').get()
    const active = database.prepare("SELECT COUNT(*) AS count FROM orders WHERE status = 'en_preparacion' AND NOT EXISTS (SELECT 1 FROM order_cancellations WHERE order_cancellations.order_id = orders.id)").get().count
    if (active >= settings.capacity) throw new AppError(409, 'La capacidad de cocina está completa.', 'KITCHEN_CAPACITY_REACHED')
    const order = database.prepare("SELECT id, status FROM orders WHERE id = ? AND status = 'pendiente' AND NOT EXISTS (SELECT 1 FROM order_cancellations WHERE order_cancellations.order_id = orders.id)").get(orderId)
    if (!order) throw new AppError(409, 'La orden ya no está disponible para preparación.', 'ORDER_STATE_INVALID')
    const next = new Date().toISOString()
    database.prepare("UPDATE orders SET status = 'en_preparacion', kitchen_entry_at = ?, updated_at = ? WHERE id = ? AND status = 'pendiente'").run(next, next, orderId)
    database.prepare('INSERT INTO order_status_history (id, order_id, from_status, to_status, changed_by, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), orderId, 'pendiente', 'en_preparacion', user.id, 'Entrada a cocina FIFO', next)
    return { id: orderId, status: 'en_preparacion' }
  })
}

export function transitionOrder(database, orderId, nextStatus, user) {
  // Cada transición valida el estado anterior y deja historial para auditoría operativa.
  return transaction(database, () => {
    const order = database.prepare('SELECT id, status FROM orders WHERE id = ? AND NOT EXISTS (SELECT 1 FROM order_cancellations WHERE order_cancellations.order_id = orders.id)').get(orderId)
    if (!order) throw new AppError(404, 'No se encontró la orden.', 'NOT_FOUND')
    const allowed = { en_preparacion: ['listo'], listo: ['cerrado'] }
    if (!allowed[order.status]?.includes(nextStatus)) throw new AppError(409, 'La transición de estado no es válida.', 'ORDER_STATE_INVALID')
    const next = new Date().toISOString()
    database.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, next, orderId)
    database.prepare('INSERT INTO order_status_history (id, order_id, from_status, to_status, changed_by, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), orderId, order.status, nextStatus, user.id, 'Actualización de cocina', next)
    return { id: orderId, status: nextStatus }
  })
}

export function reopenOrder(database, orderId, user) {
  // Reabrir devuelve una orden lista al final de la cola sin alterar su consumo original.
  return transaction(database, () => {
    const order = database.prepare("SELECT id, status FROM orders WHERE id = ? AND status = 'listo'").get(orderId)
    if (!order) throw new AppError(409, 'Sólo una orden lista puede volver a preparación.', 'ORDER_STATE_INVALID')
    const next = new Date().toISOString()
    database.prepare("UPDATE orders SET status = 'pendiente', requeued_at = ?, updated_at = ? WHERE id = ?").run(next, next, orderId)
    database.prepare('INSERT INTO order_status_history (id, order_id, from_status, to_status, changed_by, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), orderId, 'listo', 'pendiente', user.id, 'Reabierta y enviada al final de la cola', next)
    return { id: orderId, status: 'pendiente', requeuedAt: next }
  })
}
