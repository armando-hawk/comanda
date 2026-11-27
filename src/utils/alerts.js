import { getInventoryStatus, getStockByItem } from './inventory'
import { areCompatibleUnits } from './conversions'

export function getCategories(products = []) {
  return [...new Set(products.map((product) => product.category?.trim()).filter(Boolean))]
}

export function validateRecipeLines(lines = [], ingredients = []) {
  const errors = []
  const known = new Map(ingredients.map((item) => [item.id, item]))
  const seen = new Set()
  lines.forEach((line, index) => {
    const item = known.get(line.itemId)
    const quantity = Number(line.quantity)
    if (!item) errors.push({ index, field: 'itemId', message: 'Selecciona un artículo registrado en inventario.' })
    if (!Number.isFinite(quantity) || quantity <= 0) errors.push({ index, field: 'quantity', message: 'La cantidad debe ser mayor que cero.' })
    if (item && !areCompatibleUnits(line.unit, item.unit)) errors.push({ index, field: 'unit', message: `Usa una unidad compatible con ${item.unit}.` })
    if ((item?.unit === 'pza' || item?.unit === 'pieza') && !Number.isInteger(quantity)) errors.push({ index, field: 'quantity', message: 'Las unidades de conteo deben ser enteras.' })
    if (line.itemId && seen.has(line.itemId)) errors.push({ index, field: 'itemId', message: 'Este artículo ya está agregado a la receta.' })
    if (line.itemId) seen.add(line.itemId)
  })
  return errors
}

export function getOperationalAlerts(data) {
  const alerts = []
  const pending = (data.orders || []).filter((order) => order.status === 'pendiente')
  if (pending.length) alerts.push({ type: 'pedido', priority: 1, count: pending.length, destination: '/caja', message: `${pending.length} pedido${pending.length === 1 ? '' : 's'} pendiente${pending.length === 1 ? '' : 's'} de confirmación.` })
  const stock = getStockByItem(data.ingredients || [], data.movements || [])
  const attention = (data.ingredients || []).map((item) => getInventoryStatus(item, stock[item.id])).filter((item) => item.status !== 'normal')
  if (attention.length) alerts.push({ type: 'stock', priority: 2, count: attention.length, destination: '/inventario', message: `${attention.length} artículo${attention.length === 1 ? '' : 's'} requiere${attention.length === 1 ? '' : 'n'} revisión de stock.` })
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const expiring = (data.ingredients || []).filter((item) => item.nearestExpiration && (new Date(`${item.nearestExpiration}T00:00:00`).getTime() - today.getTime()) <= 7 * 24 * 60 * 60 * 1000)
  if (expiring.length) alerts.push({ type: 'vencimiento', priority: 1, count: expiring.length, destination: '/inventario', message: `${expiring.length} lote${expiring.length === 1 ? '' : 's'} vence${expiring.length === 1 ? '' : 'n'} en los próximos 7 días.` })
  const incomplete = (data.products || []).filter((product) => !(data.recipes || {})[product.id]?.length)
  if (incomplete.length) alerts.push({ type: 'receta', priority: 3, count: incomplete.length, destination: '/recetas', message: `${incomplete.length} producto${incomplete.length === 1 ? '' : 's'} no tiene${incomplete.length === 1 ? '' : 'n'} receta completa.` })
  return alerts
}
