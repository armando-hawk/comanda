import PDFDocument from 'pdfkit'
import { stockFor } from './inventoryService.js'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 42
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

const textOrDash = (value) => value === null || value === undefined || value === '' ? '—' : String(value)
const dateText = (value) => value ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—'
const moneyText = (minor) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(minor || 0) / 100)
const inventoryUnitLabel = (row, quantity, unit = row.baseUnit) => unit === 'pza' ? (Math.abs(Number(quantity)) === 1 ? (row.countLabelSingular || 'pieza') : (row.countLabelPlural || 'piezas')) : unit

export function buildDatabaseReportData(database) {
  // El reporte reúne datos de lectura y calcula stock con la misma regla del inventario operativo.
  const users = database.prepare(`SELECT users.id, users.name, roles.name AS role, users.active, users.created_at AS createdAt
    FROM users JOIN roles ON roles.id = users.role_id ORDER BY users.created_at ASC`).all().map((user) => ({ ...user, active: Boolean(user.active) }))
  const catalog = database.prepare(`SELECT products.id, products.name, categories.name AS category, products.price_minor AS priceMinor,
    products.available, products.description FROM products JOIN categories ON categories.id = products.category_id ORDER BY categories.name, products.name`).all().map((product) => ({ ...product, available: Boolean(product.available) }))
  const inventory = database.prepare(`SELECT id, name, type, base_unit AS baseUnit, minimum_stock AS minimumStock,
    quantity_precision AS quantityPrecision, count_label_singular AS countLabelSingular, count_label_plural AS countLabelPlural,
    purchase_presentation_name AS purchasePresentationName, purchase_presentation_quantity AS purchasePresentationQuantity,
    updated_at AS updatedAt FROM inventory_items ORDER BY name`).all().map((item) => ({ ...item, currentStock: stockFor(database, item), purchasePresentation: item.purchasePresentationName ? { name: item.purchasePresentationName, quantity: item.purchasePresentationQuantity } : null }))
  const recipes = database.prepare(`SELECT recipes.id, products.name AS productName, recipe_ingredients.item_id AS itemId,
    inventory_items.name AS itemName, inventory_items.base_unit AS baseUnit, inventory_items.count_label_singular AS countLabelSingular,
    inventory_items.count_label_plural AS countLabelPlural, recipe_ingredients.quantity, recipe_ingredients.unit, recipes.instructions
    FROM recipes JOIN products ON products.id = recipes.product_id
    JOIN recipe_ingredients ON recipe_ingredients.recipe_id = recipes.id
    JOIN inventory_items ON inventory_items.id = recipe_ingredients.item_id
    ORDER BY products.name, inventory_items.name`).all()
  const orders = database.prepare(`SELECT orders.id, orders.number,
    CASE WHEN order_cancellations.order_id IS NULL THEN orders.status ELSE 'cancelado' END AS status,
    orders.payment_status AS paymentStatus, orders.subtotal_minor AS subtotalMinor,
    orders.discount_minor AS discountMinor, orders.discount_percent AS discountPercent, orders.total_minor AS totalMinor, orders.created_at AS createdAt,
    order_cancellations.reason AS cancellationReason, order_cancellations.cancelled_at AS cancelledAt,
    COALESCE(order_cancellations.inventory_restored, 0) AS inventoryRestored
    FROM orders LEFT JOIN order_cancellations ON order_cancellations.order_id = orders.id ORDER BY orders.created_at DESC`).all()
  const amendments = database.prepare(`SELECT order_amendments.order_id AS orderId, order_amendments.type, order_amendments.reason,
    order_amendments.previous_total_minor AS previousTotalMinor, order_amendments.new_total_minor AS newTotalMinor,
    order_amendments.created_at AS createdAt, users.name AS changedBy
    FROM order_amendments JOIN users ON users.id = order_amendments.changed_by ORDER BY order_amendments.created_at ASC`).all()
  const adjustments = database.prepare(`SELECT order_inventory_adjustments.order_id AS orderId, order_inventory_adjustments.type,
    order_inventory_adjustments.quantity, order_inventory_adjustments.unit, inventory_items.name AS itemName,
    order_inventory_adjustments.reason, order_inventory_adjustments.created_at AS createdAt
    FROM order_inventory_adjustments JOIN inventory_items ON inventory_items.id = order_inventory_adjustments.item_id
    ORDER BY order_inventory_adjustments.created_at ASC`).all()
  orders.forEach((order) => {
    order.inventoryRestored = Boolean(order.inventoryRestored)
    order.amendments = amendments.filter((amendment) => amendment.orderId === order.id)
    order.adjustments = adjustments.filter((adjustment) => adjustment.orderId === order.id)
  })
  const payments = database.prepare(`SELECT payments.id, orders.number AS orderNumber, payments.method,
    payments.amount_minor AS amountMinor, users.name AS createdBy, payments.created_at AS createdAt
    FROM payments JOIN orders ON orders.id = payments.order_id JOIN users ON users.id = payments.created_by
    ORDER BY payments.created_at DESC`).all()
  const shifts = database.prepare(`SELECT shifts.id, users.name AS cashierName, shifts.status, shifts.starts_at AS startsAt,
    shifts.ends_at AS endsAt, COUNT(orders.id) AS orderCount, COALESCE(SUM(orders.total_minor), 0) AS totalMinor
    FROM shifts JOIN users ON users.id = shifts.cashier_id LEFT JOIN orders ON orders.shift_id = shifts.id
    GROUP BY shifts.id ORDER BY shifts.created_at DESC`).all()
  const movements = database.prepare(`SELECT inventory_movements.id, inventory_items.name AS itemName, inventory_items.base_unit AS baseUnit,
    inventory_items.count_label_singular AS countLabelSingular, inventory_items.count_label_plural AS countLabelPlural, inventory_movements.type,
    inventory_movements.quantity, inventory_movements.unit, inventory_movements.reason, inventory_movements.order_id AS orderId,
    inventory_movements.purchase_presentation_name AS purchasePresentationName, inventory_movements.purchase_presentation_quantity AS purchasePresentationQuantity,
    inventory_movements.purchase_presentation_units AS purchasePresentationUnits,
    inventory_movements.created_at AS createdAt, inventory_lots.expiration_date AS expirationDate,
    inventory_lots.remaining_quantity AS lotRemainingQuantity FROM inventory_movements JOIN inventory_items ON inventory_items.id = inventory_movements.item_id
    LEFT JOIN inventory_lots ON inventory_lots.id = inventory_movements.lot_id
    ORDER BY inventory_movements.created_at DESC`).all()

  return {
    users,
    catalog,
    inventory,
    recipes,
    orders,
    payments,
    shifts,
    movements,
    summary: { users: users.length, catalog: catalog.length, inventory: inventory.length, recipes: recipes.length, orders: orders.length, payments: payments.length, shifts: shifts.length, movements: movements.length },
  }
}

function drawTable(document, columns, rows) {
  // La tabla controla saltos de página para mantener legible la exportación completa.
  const widths = columns.map((column) => column.width || CONTENT_WIDTH / columns.length)
  const drawHeader = () => {
    const headerY = document.y
    document.save().rect(MARGIN, headerY, CONTENT_WIDTH, 19).fill('#eef2ff').restore()
    let x = MARGIN
    document.font('Helvetica-Bold').fontSize(7).fillColor('#172554')
    columns.forEach((column, index) => { document.text(column.label, x + 5, headerY + 6, { width: widths[index] - 10, lineBreak: false }); x += widths[index] })
    document.y = headerY + 23
  }
  const drawRow = (row) => {
    const values = columns.map((column) => textOrDash(column.value(row)))
    const heights = values.map((value, index) => document.heightOfString(value, { width: widths[index] - 10, font: 'Helvetica', fontSize: 7 }))
    const height = Math.max(18, ...heights) + 8
    if (document.y + height > PAGE_HEIGHT - MARGIN - 24) { document.addPage(); drawHeader() }
    const rowY = document.y
    let x = MARGIN
    document.font('Helvetica').fontSize(7).fillColor('#243247')
    values.forEach((value, index) => { document.text(value, x + 5, rowY + 5, { width: widths[index] - 10, height: height - 6, lineBreak: false }); x += widths[index] })
    document.moveTo(MARGIN, rowY + height).lineTo(MARGIN + CONTENT_WIDTH, rowY + height).strokeColor('#dbe3f0').stroke()
    document.y = rowY + height
  }
  drawHeader()
  if (!rows.length) { document.font('Helvetica-Oblique').fontSize(8).fillColor('#64748b').text('Sin registros disponibles.', MARGIN, document.y + 2); document.y += 22; return }
  rows.forEach(drawRow)
}

function drawSection(document, title, columns, rows) {
  if (document.y + 42 > PAGE_HEIGHT - MARGIN - 24) document.addPage()
  document.moveDown(0.8).font('Helvetica-Bold').fontSize(12).fillColor('#111827').text(title)
  document.moveDown(0.35)
  drawTable(document, columns, rows)
}

export function createDatabaseReportPdf(database, generatedAt = new Date()) {
  // La generación se realiza en memoria para descargar un informe sin crear archivos operativos.
  const report = buildDatabaseReportData(database)
  const document = new PDFDocument({ size: 'A4', margin: MARGIN, bufferPages: true, info: { Title: 'COMANDA — Reporte de datos del restaurante', Author: 'COMANDA' } })
  document.font('Helvetica').fillColor('#111827')
  document.fontSize(20).font('Helvetica-Bold').text('COMANDA — Reporte de datos del restaurante')
  document.fontSize(9).font('Helvetica').fillColor('#475569').text(`Generado: ${dateText(generatedAt)}`)
  document.moveDown(0.8).fontSize(10).fillColor('#1e293b').text(`Resumen: ${report.summary.users} usuarios · ${report.summary.catalog} productos · ${report.summary.inventory} artículos de inventario · ${report.summary.orders} pedidos · ${report.summary.movements} movimientos`)
  drawSection(document, 'Usuarios', [
    { label: 'Nombre', value: (row) => row.name, width: 160 },
    { label: 'Rol', value: (row) => row.role, width: 110 },
    { label: 'Estado', value: (row) => row.active ? 'Activo' : 'Inactivo', width: 90 },
    { label: 'Creado', value: (row) => dateText(row.createdAt), width: 150 },
  ], report.users)
  drawSection(document, 'Catálogo', [
    { label: 'Producto', value: (row) => row.name, width: 150 },
    { label: 'Categoría', value: (row) => row.category, width: 120 },
    { label: 'Precio', value: (row) => moneyText(row.priceMinor), width: 90 },
    { label: 'Disponible', value: (row) => row.available ? 'Sí' : 'No', width: 80 },
    { label: 'Descripción', value: (row) => row.description, width: 70 },
  ], report.catalog)
  drawSection(document, 'Inventario', [
    { label: 'Artículo', value: (row) => row.name, width: 150 },
    { label: 'Tipo', value: (row) => row.type, width: 90 },
    { label: 'Stock actual', value: (row) => `${row.currentStock} ${inventoryUnitLabel(row, row.currentStock)}`, width: 110 },
    { label: 'Mínimo', value: (row) => `${row.minimumStock} ${inventoryUnitLabel(row, row.minimumStock)}`, width: 100 },
    { label: 'Unidad base', value: (row) => row.baseUnit, width: 60 },
  ], report.inventory)
  drawSection(document, 'Recetas', [
    { label: 'Producto', value: (row) => row.productName, width: 150 },
    { label: 'Ingrediente', value: (row) => row.itemName, width: 150 },
    { label: 'Cantidad', value: (row) => `${row.quantity} ${inventoryUnitLabel(row, row.quantity, row.unit)}${row.purchasePresentationName ? ` (${row.purchasePresentationUnits} ${row.purchasePresentationName})` : ''}`, width: 100 },
    { label: 'Instrucciones', value: (row) => row.instructions, width: 110 },
  ], report.recipes)
  drawSection(document, 'Pedidos', [
    { label: 'Número', value: (row) => row.number, width: 45 },
    { label: 'Estado', value: (row) => row.status, width: 70 },
    { label: 'Pago', value: (row) => row.paymentStatus, width: 55 },
    { label: 'Descuento', value: (row) => row.discountPercent === null || row.discountPercent === undefined ? moneyText(row.discountMinor) : `${row.discountPercent}% (${moneyText(row.discountMinor)})`, width: 105 },
    { label: 'Total', value: (row) => moneyText(row.totalMinor), width: 75 },
    { label: 'Cambios / compensaciones', value: (row) => { const changes = row.amendments.map((item) => `${item.type}: ${item.reason || 'sin motivo'} (${item.changedBy})`).join(' · '); const compensations = row.adjustments.map((item) => `${item.type} ${item.quantity}${item.unit} ${item.itemName}`).join(' · '); const cancellation = row.cancellationReason ? `Cancelada: ${row.cancellationReason}${row.inventoryRestored ? ' · inventario restaurado' : ''}` : ''; return [changes, compensations ? `Compensaciones: ${compensations}` : '', cancellation].filter(Boolean).join(' · ') || 'Sin cambios' }, width: 190 },
    { label: 'Creado', value: (row) => dateText(row.createdAt), width: 76 },
  ], report.orders)
  drawSection(document, 'Pagos', [
    { label: 'Pedido', value: (row) => row.orderNumber, width: 80 },
    { label: 'Método', value: (row) => row.method, width: 120 },
    { label: 'Importe', value: (row) => moneyText(row.amountMinor), width: 100 },
    { label: 'Registró', value: (row) => row.createdBy, width: 120 },
    { label: 'Fecha', value: (row) => dateText(row.createdAt), width: 90 },
  ], report.payments)
  drawSection(document, 'Turnos de caja', [
    { label: 'Cajero', value: (row) => row.cashierName, width: 140 },
    { label: 'Estado', value: (row) => row.status, width: 90 },
    { label: 'Inicio', value: (row) => dateText(row.startsAt), width: 120 },
    { label: 'Pedidos', value: (row) => row.orderCount, width: 70 },
    { label: 'Total', value: (row) => moneyText(row.totalMinor), width: 90 },
  ], report.shifts)
  drawSection(document, 'Movimientos de inventario', [
    { label: 'Artículo', value: (row) => row.itemName, width: 130 },
    { label: 'Tipo', value: (row) => row.type, width: 70 },
    { label: 'Cantidad', value: (row) => `${row.quantity} ${row.unit}`, width: 100 },
    { label: 'Motivo / lote', value: (row) => `${row.reason}${row.expirationDate ? ` · vence ${row.expirationDate} · quedan ${row.lotRemainingQuantity} ${row.unit}` : ''}`, width: 150 },
    { label: 'Fecha', value: (row) => dateText(row.createdAt), width: 60 },
  ], report.movements)

  const range = document.bufferedPageRange()
  for (let page = range.start; page < range.start + range.count; page += 1) {
    document.switchToPage(page)
    document.font('Helvetica').fontSize(7).fillColor('#64748b').text(`Página ${page - range.start + 1} de ${range.count}`, MARGIN, PAGE_HEIGHT - MARGIN - 10, { width: CONTENT_WIDTH, align: 'right', lineBreak: false })
  }
  return document
}
