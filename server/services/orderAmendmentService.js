import crypto from 'node:crypto'
import { AppError } from '../errors.js'
import { areCompatibleUnits, convertUnit } from './units.js'
import { allocateConsumption, availableStockFor, recordMovement, stockFor } from './inventoryService.js'

function now() { return new Date().toISOString() }
function transaction(database, callback) { database.exec('BEGIN IMMEDIATE'); try { const result = callback(); database.exec('COMMIT'); return result } catch (error) { database.exec('ROLLBACK'); throw error } }

export function getCurrentSnapshotRows(database, orderId) {
  // Las modificaciones parten de la última instantánea válida, no de la receta actual.
  const latest = database.prepare("SELECT id FROM order_amendments WHERE order_id = ? AND type = 'modificacion' ORDER BY created_at DESC, rowid DESC LIMIT 1").get(orderId)
  if (latest) return database.prepare('SELECT order_item_id AS orderItemId, item_id AS itemId, item_name AS itemName, quantity, unit FROM order_amendment_snapshots WHERE amendment_id = ? ORDER BY rowid').all(latest.id)
  return database.prepare(`SELECT snapshots.order_item_id AS orderItemId, snapshots.item_id AS itemId, snapshots.item_name AS itemName, snapshots.quantity, snapshots.unit
    FROM order_recipe_snapshots AS snapshots JOIN order_items ON order_items.id = snapshots.order_item_id
    WHERE order_items.order_id = ? AND order_items.active = 1 ORDER BY snapshots.rowid`).all(orderId)
}

function rawOrder(database, orderId) {
  return database.prepare(`SELECT orders.*, order_cancellations.reason AS cancellationReason, order_cancellations.cancelled_at AS cancelledAt,
    order_cancellations.inventory_restored AS inventoryRestored
    FROM orders LEFT JOIN order_cancellations ON order_cancellations.order_id = orders.id WHERE orders.id = ?`).get(orderId)
}

function requirementMap(database, rows) {
  const grouped = new Map()
  rows.forEach((row) => {
    const item = database.prepare('SELECT base_unit AS baseUnit FROM inventory_items WHERE id = ?').get(row.itemId)
    if (!item) throw new AppError(409, `El inventario de ${row.itemName || row.itemId} ya no existe.`, 'INVENTORY_ITEM_MISSING')
    const quantity = convertUnit(row.quantity, row.unit, item.baseUnit)
    const current = grouped.get(row.itemId) || { itemId: row.itemId, itemName: row.itemName, quantity: 0, unit: item.baseUnit }
    current.quantity += quantity
    grouped.set(row.itemId, current)
  })
  return grouped
}

function activeItems(database, orderId) { return database.prepare('SELECT id, product_id AS productId, product_name AS productName, quantity, unit_price_minor AS unitPriceMinor FROM order_items WHERE order_id = ? AND active = 1').all(orderId) }

function orderSnapshots(database, orderId) {
  const rows = getCurrentSnapshotRows(database, orderId)
  const grouped = new Map()
  rows.forEach((row) => { grouped.set(row.orderItemId, [...(grouped.get(row.orderItemId) || []), row]) })
  return grouped
}

function ensureActor(database, user) {
  if (!['administrador', 'cajero'].includes(user?.role)) throw new AppError(403, 'Cocina no puede modificar ni cancelar pedidos.', 'FORBIDDEN')
  if (user.role === 'cajero' && !database.prepare("SELECT id FROM shifts WHERE cashier_id = ? AND status = 'activo' LIMIT 1").get(user.id)) throw new AppError(409, 'No tienes un turno autorizado y activo.', 'SHIFT_REQUIRED')
}

function ensureEditable(order) {
  if (!order) throw new AppError(404, 'No se encontró la orden.', 'NOT_FOUND')
  if (order.cancellationReason !== null && order.cancellationReason !== undefined) throw new AppError(409, 'La orden ya está cancelada.', 'ORDER_ALREADY_CANCELLED')
  if (order.status === 'listo') throw new AppError(409, 'La orden ya fue despachada por cocina y no admite modificaciones ni cancelación.', 'ORDER_DISPATCHED')
  if (!['pendiente', 'en_preparacion'].includes(order.status)) throw new AppError(409, 'La orden ya no admite modificaciones normales.', 'ORDER_STATE_INVALID')
  if (order.payment_status === 'pagado') throw new AppError(409, 'La orden ya está pagada; los cambios requieren un proceso de reembolso que no está disponible.', 'ORDER_PAID')
}

function validateLine(line) {
  if (!line?.productId || !Number.isInteger(Number(line.quantity)) || Number(line.quantity) <= 0) throw new AppError(400, 'Los productos y cantidades del pedido no son válidos.', 'VALIDATION_ERROR')
  return Number(line.quantity)
}

function buildDesired(database, orderId, input) {
  if (!Array.isArray(input.items) || !input.items.length) throw new AppError(400, 'El pedido debe conservar al menos un producto.', 'VALIDATION_ERROR')
  const currentItems = activeItems(database, orderId)
  const currentByProduct = new Map(currentItems.map((item) => [item.productId, item]))
  const allByProduct = new Map(database.prepare('SELECT id, product_id AS productId, active FROM order_items WHERE order_id = ?').all(orderId).map((item) => [item.productId, item]))
  const productIds = input.items.map((line) => line.productId)
  if (new Set(productIds).size !== productIds.length) throw new AppError(400, 'No repitas un producto en el pedido.', 'VALIDATION_ERROR')
  const placeholders = productIds.map(() => '?').join(',')
  const products = new Map(database.prepare(`SELECT id, name, price_minor AS priceMinor, available, archived FROM products WHERE id IN (${placeholders})`).all(...productIds).map((product) => [product.id, product]))
  const currentSnapshots = orderSnapshots(database, orderId)
  const desiredItems = []
  const desiredSnapshots = []
  let subtotalMinor = 0

  input.items.forEach((line) => {
    const quantity = validateLine(line)
    const current = currentByProduct.get(line.productId)
    const product = products.get(line.productId)
    const isRestricted = !product || Boolean(product.archived) || !Boolean(product.available)
    if (!product || (isRestricted && (!current || quantity > current.quantity))) throw new AppError(400, 'Uno de los productos no está disponible.', 'VALIDATION_ERROR')
    const existingRow = current || allByProduct.get(line.productId)
    const itemId = existingRow?.id || crypto.randomUUID()
    const productName = current?.productName || product.name
    const unitPriceMinor = current ? current.unitPriceMinor : product.priceMinor
    desiredItems.push({ id: itemId, productId: line.productId, productName, quantity, unitPriceMinor })
    subtotalMinor += unitPriceMinor * quantity
    if (current) {
      const snapshots = currentSnapshots.get(current.id) || []
      snapshots.forEach((snapshot) => desiredSnapshots.push({ orderItemId: itemId, itemId: snapshot.itemId, itemName: snapshot.itemName, quantity: snapshot.quantity / current.quantity * quantity, unit: snapshot.unit }))
    } else {
      const recipe = database.prepare(`SELECT recipe_ingredients.item_id AS itemId, inventory_items.name AS itemName, recipe_ingredients.quantity, recipe_ingredients.unit
        FROM recipes JOIN recipe_ingredients ON recipe_ingredients.recipe_id = recipes.id JOIN inventory_items ON inventory_items.id = recipe_ingredients.item_id
        WHERE recipes.product_id = ?`).all(line.productId)
      if (!recipe.length) throw new AppError(409, `El producto ${product.name} no tiene receta completa.`, 'RECIPE_REQUIRED')
      recipe.forEach((snapshot) => desiredSnapshots.push({ orderItemId: itemId, itemId: snapshot.itemId, itemName: snapshot.itemName, quantity: snapshot.quantity * quantity, unit: snapshot.unit }))
    }
  })
  const storedDiscount = orderDiscount(database, orderId)
  let discountMinor = storedDiscount.discountMinor
  let discountPercent = storedDiscount.discountPercent
  if (input.discountPercent !== undefined) {
    discountPercent = Number(input.discountPercent)
    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) throw new AppError(400, 'El descuento debe ser un porcentaje entre 0 y 100.', 'VALIDATION_ERROR')
    discountMinor = Math.round(subtotalMinor * discountPercent / 100)
  } else if (input.discountMinor !== undefined) {
    discountPercent = null
    discountMinor = Number(input.discountMinor)
  } else if (discountPercent !== null && discountPercent !== undefined) {
    discountMinor = Math.round(subtotalMinor * discountPercent / 100)
  }
  if (!Number.isInteger(discountMinor) || discountMinor < 0 || discountMinor > subtotalMinor) throw new AppError(400, 'El descuento no puede superar el subtotal.', 'VALIDATION_ERROR')
  const existingNotes = database.prepare('SELECT notes FROM orders WHERE id = ?').get(orderId)?.notes || ''
  return { desiredItems, desiredSnapshots, requirements: [...requirementMap(database, desiredSnapshots).values()], subtotalMinor, discountMinor, discountPercent, totalMinor: subtotalMinor - discountMinor, notes: String(input.notes ?? existingNotes).trim().slice(0, 500) }
}

function orderDiscount(database, orderId) { return database.prepare('SELECT discount_minor AS discountMinor, discount_percent AS discountPercent FROM orders WHERE id = ?').get(orderId) }

function appliedConsumption(database, orderId) {
  const totals = new Map()
  const add = (itemId, quantity) => totals.set(itemId, (totals.get(itemId) || 0) + quantity)
  database.prepare(`SELECT inventory_movements.item_id AS itemId, inventory_movements.quantity, inventory_movements.unit, inventory_items.base_unit AS baseUnit
    FROM inventory_movements JOIN inventory_items ON inventory_items.id = inventory_movements.item_id WHERE inventory_movements.order_id = ? AND inventory_movements.type = 'salida'`).all(orderId).forEach((row) => add(row.itemId, convertUnit(row.quantity, row.unit, row.baseUnit)))
  database.prepare(`SELECT item_id AS itemId, quantity, unit, type FROM order_inventory_adjustments WHERE order_id = ?`).all(orderId).forEach((row) => {
    const item = database.prepare('SELECT base_unit AS baseUnit FROM inventory_items WHERE id = ?').get(row.itemId)
    const quantity = convertUnit(row.quantity, row.unit, item.baseUnit)
    add(row.itemId, row.type === 'salida' ? quantity : -quantity)
  })
  return totals
}

function reconciliationPlan(database, orderId, desiredRequirements, { automaticRestore, restoreUnused = [] }) {
  const applied = appliedConsumption(database, orderId)
  const desired = new Map(desiredRequirements.map((row) => [row.itemId, row.quantity]))
  const plan = []
  const explicit = new Map()
  restoreUnused.forEach((row) => {
    if (!row?.itemId || !Number.isFinite(Number(row.quantity)) || Number(row.quantity) <= 0) throw new AppError(400, 'La devolución de insumos no es válida.', 'VALIDATION_ERROR')
    const item = database.prepare('SELECT id, base_unit AS baseUnit FROM inventory_items WHERE id = ?').get(row.itemId)
    if (!item || !areCompatibleUnits(row.unit, item.baseUnit)) throw new AppError(400, 'La unidad del insumo a devolver no es compatible.', 'VALIDATION_ERROR')
    explicit.set(row.itemId, (explicit.get(row.itemId) || 0) + convertUnit(Number(row.quantity), row.unit, item.baseUnit))
  })
  explicit.forEach((quantity, itemId) => {
    const available = applied.get(itemId) || 0
    const maxSafe = automaticRestore ? available : Math.max(0, available - (desired.get(itemId) || 0))
    if (quantity > maxSafe) throw new AppError(409, 'La cantidad a devolver supera los insumos que pueden restaurarse con seguridad.', 'UNUSED_QUANTITY_INVALID')
    plan.push({ itemId, type: 'entrada', quantity })
    applied.set(itemId, available - quantity)
  })
  if (automaticRestore) {
    applied.forEach((quantity, itemId) => { const target = desired.get(itemId) || 0; if (quantity > target) { plan.push({ itemId, type: 'entrada', quantity: quantity - target }); applied.set(itemId, target) } })
  }
  desired.forEach((quantity, itemId) => { const current = applied.get(itemId) || 0; if (quantity > current) plan.push({ itemId, type: 'salida', quantity: quantity - current }) })
  return plan
}

function applyPlan(database, order, amendmentId, plan, user) {
  // El plan compensa consumos y nuevas necesidades sin borrar movimientos históricos.
  const outgoing = new Map()
  const incoming = new Map()
  plan.forEach((entry) => { const target = entry.type === 'salida' ? outgoing : incoming; target.set(entry.itemId, (target.get(entry.itemId) || 0) + entry.quantity) })
  outgoing.forEach((quantity, itemId) => {
    const item = database.prepare('SELECT id, name, base_unit AS baseUnit FROM inventory_items WHERE id = ?').get(itemId)
    const current = availableStockFor(database, item)
    if (current - quantity + (incoming.get(itemId) || 0) < 0) throw new AppError(409, `Stock insuficiente para ${item.name}.`, 'INSUFFICIENT_STOCK')
  })
  const originalAllocations = (itemId, quantity) => {
    const allocations = []
    let remaining = quantity
    database.prepare(`SELECT inventory_movement_lots.lot_id AS lotId, inventory_movement_lots.quantity
      FROM inventory_movement_lots JOIN inventory_movements ON inventory_movements.id = inventory_movement_lots.movement_id
      WHERE inventory_movements.order_id = ? AND inventory_movements.item_id = ? AND inventory_movements.type = 'salida'
      ORDER BY inventory_movements.created_at, inventory_movement_lots.id`).all(order.id, itemId).forEach((row) => {
      if (remaining <= 0) return
      const allocated = Math.min(remaining, row.quantity); allocations.push({ lotId: row.lotId, quantity: allocated }); remaining -= allocated
    })
    return allocations
  }
  plan.forEach((entry) => {
    const item = database.prepare('SELECT id, base_unit AS baseUnit FROM inventory_items WHERE id = ?').get(entry.itemId)
    const createdAt = now(); const reason = entry.type === 'entrada' ? `Restitución de modificación de orden #${order.number}` : `Consumo adicional de modificación de orden #${order.number}`
    const movement = entry.type === 'salida'
      ? allocateConsumption(database, { ...item, name: database.prepare('SELECT name FROM inventory_items WHERE id = ?').get(item.id).name }, entry.quantity, { reason, createdBy: user.id })
      : recordMovement(database, { item: { ...item, name: database.prepare('SELECT name FROM inventory_items WHERE id = ?').get(item.id).name }, type: 'entrada', quantity: entry.quantity, reason, createdBy: user.id, lotAllocations: order.status === 'pendiente' ? originalAllocations(item.id, entry.quantity) : [] })
    const movementId = movement.movementId
    database.prepare('INSERT INTO order_inventory_adjustments (id, order_id, amendment_id, item_id, movement_id, type, quantity, unit, created_by, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), order.id, amendmentId, item.id, movementId, entry.type, entry.quantity, item.baseUnit, user.id, reason, createdAt)
  })
}

function updateOrderItems(database, orderId, desiredItems) {
  const currentRows = database.prepare('SELECT id, product_id AS productId FROM order_items WHERE order_id = ?').all(orderId)
  const desiredIds = new Set(desiredItems.map((item) => item.productId))
  currentRows.filter((row) => !desiredIds.has(row.productId)).forEach((row) => database.prepare('UPDATE order_items SET active = 0, removed_at = ? WHERE id = ?').run(now(), row.id))
  const rows = new Map(currentRows.map((row) => [row.productId, row]))
  desiredItems.forEach((item) => {
    const row = rows.get(item.productId)
    if (row) database.prepare('UPDATE order_items SET product_name = ?, quantity = ?, unit_price_minor = ?, active = 1, removed_at = NULL WHERE id = ?').run(item.productName, item.quantity, item.unitPriceMinor, row.id)
    else database.prepare('INSERT INTO order_items (id, order_id, product_id, product_name, quantity, unit_price_minor, active) VALUES (?, ?, ?, ?, ?, ?, 1)').run(item.id, orderId, item.productId, item.productName, item.quantity, item.unitPriceMinor)
  })
}

function details(database, orderId) {
  const order = rawOrder(database, orderId)
  if (!order) return null
  const status = order.cancellationReason === null || order.cancellationReason === undefined ? order.status : 'cancelado'
  const items = activeItems(database, orderId).map((item) => ({ ...item, price: item.unitPriceMinor / 100 }))
  const requirements = [...requirementMap(database, getCurrentSnapshotRows(database, orderId)).values()]
  return { id: order.id, number: order.number, cashierId: order.cashier_id, paymentPolicy: order.payment_policy, status, paymentStatus: order.payment_status, subtotalMinor: order.subtotal_minor, discountMinor: order.discount_minor, discountPercent: order.discount_percent, totalMinor: order.total_minor, notes: order.notes, confirmedAt: order.confirmed_at, kitchenEntryAt: order.kitchen_entry_at, requeuedAt: order.requeued_at, consumptionApplied: order.consumption_applied, createdAt: order.created_at, updatedAt: order.updated_at, cancelledAt: order.cancelledAt, cancellationReason: order.cancellationReason, inventoryRestored: Boolean(order.inventoryRestored), items, requirements }
}

export function getOrderDetails(database, orderId) { return details(database, orderId) }

export function modifyOrder(database, orderId, input, user) {
  // Las modificaciones se aplican dentro de una transacción para mantener pedido e inventario alineados.
  return transaction(database, () => {
    ensureActor(database, user)
    const order = rawOrder(database, orderId); ensureEditable(order)
    const desired = buildDesired(database, orderId, input)
    if (!order.consumption_applied) {
      const current = database.prepare('SELECT id, name, base_unit AS baseUnit FROM inventory_items').all()
      desired.requirements.forEach((requirement) => { const item = current.find((candidate) => candidate.id === requirement.itemId); if (!item || stockFor(database, item) < requirement.quantity) throw new AppError(409, `Stock insuficiente para ${requirement.itemName}.`, 'INSUFFICIENT_STOCK') })
    }
    const preparationStarted = order.status === 'en_preparacion'
    if (preparationStarted && input.acknowledgePreparation !== true) throw new AppError(409, 'Confirma las consecuencias del cambio porque la preparación ya comenzó.', 'PREPARATION_CONFIRMATION_REQUIRED')
    const amendmentId = crypto.randomUUID(); const createdAt = now()
    database.prepare('INSERT INTO order_amendments (id, order_id, type, reason, changed_by, previous_total_minor, new_total_minor, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(amendmentId, order.id, 'modificacion', String(input.reason || '').trim(), user.id, order.total_minor, desired.totalMinor, JSON.stringify({ previousItems: activeItems(database, orderId), nextItems: desired.desiredItems }), createdAt)
    const plan = order.consumption_applied
      ? reconciliationPlan(database, orderId, desired.requirements, { automaticRestore: order.status === 'pendiente', restoreUnused: preparationStarted ? (input.restoreUnused || []) : [] })
      : []
    if (plan.length) applyPlan(database, order, amendmentId, plan, user)
    updateOrderItems(database, orderId, desired.desiredItems)
    const snapshotInsert = database.prepare('INSERT INTO order_amendment_snapshots (id, amendment_id, order_id, order_item_id, item_id, item_name, quantity, unit) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    desired.desiredSnapshots.forEach((snapshot) => snapshotInsert.run(crypto.randomUUID(), amendmentId, orderId, snapshot.orderItemId, snapshot.itemId, snapshot.itemName, snapshot.quantity, snapshot.unit))
    let nextStatus = order.status
    const hasAdditionalConsumption = plan.some((entry) => entry.type === 'salida')
    const updatedAt = now()
    database.prepare('UPDATE orders SET status = ?, subtotal_minor = ?, discount_minor = ?, discount_percent = ?, total_minor = ?, notes = ?, updated_at = ?, requeued_at = CASE WHEN ? <> ? THEN ? ELSE requeued_at END WHERE id = ?').run(nextStatus, desired.subtotalMinor, desired.discountMinor, desired.discountPercent, desired.totalMinor, desired.notes, updatedAt, nextStatus, order.status, updatedAt, order.id)
    if (nextStatus !== order.status) database.prepare('INSERT INTO order_status_history (id, order_id, from_status, to_status, changed_by, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), order.id, order.status, nextStatus, user.id, 'Orden modificada y requiere preparación adicional', updatedAt)
    return details(database, orderId)
  })
}

export function cancelOrder(database, orderId, input, user) {
  // La cancelación registra el motivo y restaura inventario sólo una vez cuando corresponde.
  return transaction(database, () => {
    ensureActor(database, user)
    const order = rawOrder(database, orderId); ensureEditable(order)
    const reason = String(input.reason || '').trim()
    if (!reason) throw new AppError(400, 'Indica el motivo de cancelación.', 'CANCELLATION_REASON_REQUIRED')
    const preparationStarted = order.status === 'en_preparacion'
    if (preparationStarted && input.acknowledgePreparation !== true) throw new AppError(409, 'Confirma las consecuencias de cancelar porque la preparación ya comenzó.', 'PREPARATION_CONFIRMATION_REQUIRED')
    const amendmentId = crypto.randomUUID(); const createdAt = now()
    const applied = order.consumption_applied ? appliedConsumption(database, orderId) : new Map()
    const desired = []
    const plan = order.consumption_applied ? reconciliationPlan(database, orderId, desired, { automaticRestore: order.status === 'pendiente', restoreUnused: preparationStarted ? (input.restoreUnused || []) : [] }) : []
    database.prepare('INSERT INTO order_amendments (id, order_id, type, reason, changed_by, previous_total_minor, new_total_minor, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(amendmentId, order.id, 'cancelacion', reason, user.id, order.total_minor, 0, JSON.stringify({ status: order.status, appliedConsumption: [...applied.entries()] }), createdAt)
    applyPlan(database, order, amendmentId, plan, user)
    database.prepare('INSERT INTO order_cancellations (order_id, amendment_id, reason, cancelled_by, cancelled_at, inventory_restored, restore_details_json) VALUES (?, ?, ?, ?, ?, ?, ?)').run(order.id, amendmentId, reason, user.id, createdAt, plan.some((entry) => entry.type === 'entrada') ? 1 : 0, JSON.stringify(plan.filter((entry) => entry.type === 'entrada')))
    database.prepare('INSERT INTO order_status_history (id, order_id, from_status, to_status, changed_by, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), order.id, order.status, 'cancelado', user.id, reason, createdAt)
    return details(database, orderId)
  })
}
