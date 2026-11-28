import crypto from 'node:crypto'
import { AppError } from '../errors.js'
import { convertUnit } from './units.js'
import { allocateConsumption, availableStockFor } from './inventoryService.js'
import { getProductAvailability } from './catalogService.js'
import { getCurrentSnapshotRows, getOrderDetails, modifyOrder, cancelOrder } from './orderAmendmentService.js'

function timestamp() { return new Date().toISOString() }

function runTransaction(database, callback) {
  // Las operaciones de una orden y su inventario deben confirmarse o revertirse juntas.
  database.exec('BEGIN IMMEDIATE')
  try { const result = callback(); database.exec('COMMIT'); return result } catch (error) { database.exec('ROLLBACK'); throw error }
}

function getRequirements(database, orderId) {
  const rows = getCurrentSnapshotRows(database, orderId)
  const grouped = new Map()
  rows.forEach((row) => {
    const item = database.prepare('SELECT base_unit AS baseUnit FROM inventory_items WHERE id = ?').get(row.itemId)
    if (!item) throw new AppError(409, `El inventario de ${row.itemName || row.itemId} ya no existe.`, 'INVENTORY_ITEM_MISSING')
    const product = database.prepare('SELECT product_name AS productName FROM order_items WHERE id = ?').get(row.orderItemId)
    const current = grouped.get(row.itemId) || { ...row, quantity: 0, unit: item.baseUnit, productNames: [] }
    current.quantity += convertUnit(row.quantity, row.unit, item.baseUnit)
    if (product?.productName && !current.productNames.includes(product.productName)) current.productNames.push(product.productName)
    grouped.set(row.itemId, current)
  })
  return [...grouped.values()]
}

function normalizeDiscount(input, subtotalMinor) {
  // Los importes se calculan en centavos para evitar errores de redondeo monetario.
  if (input.discountPercent === undefined || input.discountPercent === null || input.discountPercent === '') return { percent: null, minor: Math.max(0, Number(input.discountMinor) || 0) }
  const percent = Number(input.discountPercent)
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new AppError(400, 'El descuento debe ser un porcentaje entre 0 y 100.', 'VALIDATION_ERROR')
  const minor = Math.round(subtotalMinor * percent / 100)
  return { percent, minor }
}

function ensureOrderRequirements(database, orderId) {
  // Antes de confirmar se vuelve a comprobar el stock actual, no sólo el de creación.
  const failures = []
  getRequirements(database, orderId).forEach((requirement) => {
    const item = database.prepare('SELECT id, name, base_unit AS baseUnit FROM inventory_items WHERE id = ?').get(requirement.itemId)
    if (!item) return failures.push({ itemId: requirement.itemId, message: `El inventario de ${requirement.itemName || requirement.itemId} ya no existe.` })
    const currentStock = availableStockFor(database, item)
    const needed = convertUnit(requirement.quantity, requirement.unit, item.baseUnit)
    if (currentStock < needed) failures.push({ itemId: item.id, itemName: item.name, requestedQuantity: needed, maxPreparable: currentStock, limitingItem: item.name, unit: item.baseUnit, products: requirement.productNames || [], message: `Stock insuficiente para preparar ${requirement.productNames?.join(', ') || 'el pedido'}. Insumo limitante: ${item.name}. Puedes preparar hasta ${currentStock} ${item.baseUnit}; se solicitaron ${needed} ${item.baseUnit}.` })
  })
  if (failures.length) throw new AppError(409, 'No se puede confirmar la orden porque el inventario es insuficiente.', 'INSUFFICIENT_STOCK', { failures })
}

export function createOrder(database, input, user) {
  // La creación guarda una instantánea de receta para conservar el contexto histórico del pedido.
  return runTransaction(database, () => {
    const shift = user.role === 'administrador' ? null : database.prepare("SELECT id FROM shifts WHERE cashier_id = ? AND status = 'activo' ORDER BY starts_at DESC LIMIT 1").get(user.id)
    if (user.role !== 'administrador' && !shift) throw new AppError(409, 'No tienes un turno autorizado y activo.', 'SHIFT_REQUIRED')
    if (!Array.isArray(input.items) || !input.items.length) throw new AppError(400, 'Agrega al menos un producto.', 'VALIDATION_ERROR')
    const settings = database.prepare('SELECT payment_policy AS paymentPolicy FROM restaurant_settings WHERE id = 1').get()
    const products = new Map()
    const productIds = input.items.map((item) => item.productId)
    const placeholders = productIds.map(() => '?').join(',')
    database.prepare(`SELECT products.*, categories.name AS category FROM products JOIN categories ON categories.id = products.category_id WHERE products.id IN (${placeholders})`).all(...productIds).forEach((product) => products.set(product.id, product))
    const orderId = crypto.randomUUID(); const number = String(1000 + (database.prepare('SELECT COUNT(*) AS count FROM orders').get().count || 0) + 1); const notes = String(input.notes || '').trim().slice(0, 500)
    let subtotalMinor = 0
    const orderItems = []
    input.items.forEach((line) => { const product = products.get(line.productId); const availability = product ? getProductAvailability(database, product) : null; if (!product || !Number.isInteger(line.quantity) || line.quantity <= 0) throw new AppError(400, 'Uno de los productos o sus cantidades no es válido.', 'VALIDATION_ERROR'); if (product.archived || !product.available) throw new AppError(400, 'Uno de los productos no está disponible.', 'PRODUCT_NOT_AVAILABLE'); if (availability && !availability.hasCompleteRecipe) throw new AppError(409, `El producto ${product.name} no tiene receta completa.`, 'RECIPE_REQUIRED'); const itemId = crypto.randomUUID(); subtotalMinor += product.price_minor * line.quantity; orderItems.push({ id: itemId, product, quantity: line.quantity }) })
    const discount = normalizeDiscount(input, subtotalMinor)
    if (!Number.isInteger(discount.minor) || discount.minor < 0 || discount.minor > subtotalMinor) throw new AppError(400, 'El descuento no puede superar el subtotal.', 'VALIDATION_ERROR')
    const recipeByProduct = new Map(database.prepare(`SELECT recipes.id AS recipeId, recipes.product_id AS productId, recipes.instructions, recipe_ingredients.item_id AS itemId, recipe_ingredients.quantity, recipe_ingredients.unit, inventory_items.name AS itemName FROM recipes JOIN recipe_ingredients ON recipe_ingredients.recipe_id = recipes.id JOIN inventory_items ON inventory_items.id = recipe_ingredients.item_id WHERE recipes.product_id IN (${placeholders})`).all(...productIds).map((row) => [`${row.productId}:${row.itemId}`, row]))
    const timestampValue = timestamp()
    database.prepare('INSERT INTO orders (id, number, cashier_id, shift_id, payment_policy, status, payment_status, subtotal_minor, discount_minor, discount_percent, total_minor, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(orderId, number, user.id, shift?.id || null, settings.paymentPolicy, 'pendiente', 'pendiente', subtotalMinor, discount.minor, discount.percent, subtotalMinor - discount.minor, notes, timestampValue, timestampValue)
    const orderItemInsert = database.prepare('INSERT INTO order_items (id, order_id, product_id, product_name, quantity, unit_price_minor) VALUES (?, ?, ?, ?, ?, ?)')
    const snapshotInsert = database.prepare('INSERT INTO order_recipe_snapshots (id, order_item_id, item_id, item_name, quantity, unit) VALUES (?, ?, ?, ?, ?, ?)')
    orderItems.forEach(({ id, product, quantity }) => {
      orderItemInsert.run(id, orderId, product.id, product.name, quantity, product.price_minor)
      const recipeLines = database.prepare('SELECT recipe_ingredients.item_id AS itemId, inventory_items.name AS itemName, recipe_ingredients.quantity, recipe_ingredients.unit FROM recipes JOIN recipe_ingredients ON recipe_ingredients.recipe_id = recipes.id JOIN inventory_items ON inventory_items.id = recipe_ingredients.item_id WHERE recipes.product_id = ?').all(product.id)
      if (!recipeLines.length) throw new AppError(409, `El producto ${product.name} no tiene receta completa.`, 'RECIPE_REQUIRED')
      recipeLines.forEach((line) => snapshotInsert.run(crypto.randomUUID(), id, line.itemId, line.itemName, line.quantity * quantity, line.unit))
    })
    ensureOrderRequirements(database, orderId)
    return { id: orderId, number, paymentPolicy: settings.paymentPolicy, status: 'pendiente', paymentStatus: 'pendiente', subtotalMinor, discountMinor: discount.minor, discountPercent: discount.percent, totalMinor: subtotalMinor - discount.minor, notes }
  })
}

export function registerPayment(database, orderId, input, user) {
  // El pago es idempotente: un pedido ya pagado no genera un segundo registro.
  return runTransaction(database, () => {
    const order = database.prepare(`SELECT orders.id, orders.total_minor AS totalMinor, orders.payment_status AS paymentStatus,
      order_cancellations.order_id AS cancelledOrderId
      FROM orders LEFT JOIN order_cancellations ON order_cancellations.order_id = orders.id WHERE orders.id = ?`).get(orderId)
    if (!order) throw new AppError(404, 'No se encontró la orden.', 'NOT_FOUND')
    if (order.cancelledOrderId) throw new AppError(409, 'La orden está cancelada y no admite pagos.', 'ORDER_CANCELLED')
    if (order.paymentStatus === 'pagado') return { ok: true, alreadyPaid: true }
    if (!input.method?.trim()) throw new AppError(400, 'Selecciona un método de pago.', 'VALIDATION_ERROR')
    database.prepare('INSERT INTO payments (id, order_id, method, amount_minor, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), order.id, input.method.trim(), order.totalMinor, user.id, timestamp())
    database.prepare("UPDATE orders SET payment_status = 'pagado', updated_at = ? WHERE id = ?").run(timestamp(), order.id)
    return { ok: true, alreadyPaid: false }
  })
}

export function confirmOrder(database, orderId, user) {
  // Confirmar valida pago, capacidad y stock; después aplica el consumo una sola vez.
  return runTransaction(database, () => {
    const order = database.prepare(`SELECT orders.id, orders.number, orders.status, orders.payment_policy AS paymentPolicy,
      orders.payment_status AS paymentStatus, orders.consumption_applied AS consumptionApplied,
      order_cancellations.order_id AS cancelledOrderId
      FROM orders LEFT JOIN order_cancellations ON order_cancellations.order_id = orders.id WHERE orders.id = ?`).get(orderId)
    if (!order) throw new AppError(404, 'No se encontró la orden.', 'NOT_FOUND')
    if (order.cancelledOrderId) throw new AppError(409, 'La orden está cancelada y no puede confirmarse.', 'ORDER_CANCELLED')
    if (order.consumptionApplied) return { id: order.id, status: order.status, alreadyConfirmed: true }
    if (order.paymentPolicy === 'before_preparation' && order.paymentStatus !== 'pagado') throw new AppError(409, 'Registra el pago antes de enviar la orden a cocina.', 'PAYMENT_REQUIRED')
    ensureOrderRequirements(database, orderId)
    const capacity = database.prepare('SELECT kitchen_capacity AS capacity FROM restaurant_settings WHERE id = 1').get()?.capacity || 1
    const activeOrders = database.prepare("SELECT COUNT(*) AS count FROM orders WHERE status = 'en_preparacion'").get().count
    const nextStatus = activeOrders >= capacity ? 'pendiente' : 'en_preparacion'
    getRequirements(database, orderId).forEach((requirement) => {
      const item = database.prepare('SELECT id, name, base_unit AS baseUnit FROM inventory_items WHERE id = ?').get(requirement.itemId)
      allocateConsumption(database, item, requirement.quantity, { orderId: order.id, createdBy: user.id, reason: `Consumo de orden #${order.number}` })
    })
    const nextTimestamp = timestamp()
    database.prepare("UPDATE orders SET status = ?, confirmed_at = ?, kitchen_entry_at = ?, consumption_applied = 1, updated_at = ? WHERE id = ? AND consumption_applied = 0").run(nextStatus, nextTimestamp, nextTimestamp, nextTimestamp, order.id)
    database.prepare('INSERT INTO order_status_history (id, order_id, from_status, to_status, changed_by, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), order.id, order.status, nextStatus, user.id, nextStatus === 'pendiente' ? 'Orden confirmada; queda en cola por capacidad' : 'Orden confirmada', nextTimestamp)
    return { id: order.id, status: nextStatus, alreadyConfirmed: false }
  })
}

export function closeOrder(database, orderId, user) {
  // El cierre sólo se permite cuando cocina terminó y el pago está registrado.
  return runTransaction(database, () => {
    const order = database.prepare(`SELECT orders.id, orders.status, orders.payment_status AS paymentStatus,
      order_cancellations.order_id AS cancelledOrderId
      FROM orders LEFT JOIN order_cancellations ON order_cancellations.order_id = orders.id WHERE orders.id = ?`).get(orderId)
    if (!order) throw new AppError(404, 'No se encontró la orden.', 'NOT_FOUND')
    if (order.cancelledOrderId) throw new AppError(409, 'La orden está cancelada y no puede cerrarse.', 'ORDER_CANCELLED')
    if (order.status === 'cerrado') return { id: order.id, status: 'cerrado', alreadyClosed: true }
    if (order.status !== 'listo' || order.paymentStatus !== 'pagado') throw new AppError(409, 'La orden debe estar lista y pagada antes de cerrarse.', 'ORDER_STATE_INVALID')
    const next = timestamp()
    database.prepare("UPDATE orders SET status = 'cerrado', updated_at = ? WHERE id = ? AND status = 'listo'").run(next, order.id)
    database.prepare('INSERT INTO order_status_history (id, order_id, from_status, to_status, changed_by, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), order.id, 'listo', 'cerrado', user.id, 'Orden cerrada en caja', next)
    return { id: order.id, status: 'cerrado', alreadyClosed: false }
  })
}

export { getOrderDetails, modifyOrder, cancelOrder }
