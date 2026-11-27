import { getInventoryStatus, getStockByItem } from './inventory'
import { areCompatibleUnits } from './conversions'
import { formatInventoryQuantity } from './format'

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

function dateOnly(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  const text = String(value || '').trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : new Date(value || Date.now()).toISOString().slice(0, 10)
}

function formatDate(value) {
  return new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${value}T00:00:00Z`))
}

export function getOperationalAlerts(data, role = 'administrador', referenceDate = new Date()) {
  const alerts = []
  const pending = (data.orders || []).filter((order) => order.status === 'pendiente')
  if (pending.length) alerts.push({ type: 'pedido', priority: 1, count: pending.length, destination: '/caja', message: `${pending.length} pedido${pending.length === 1 ? '' : 's'} pendiente${pending.length === 1 ? '' : 's'} de confirmación.` })
  const stock = getStockByItem(data.ingredients || [], data.movements || [])
  const attention = (data.ingredients || []).map((item) => getInventoryStatus(item, stock[item.id])).filter((item) => item.status !== 'normal')
  if (attention.length) alerts.push({ type: 'stock', priority: 2, count: attention.length, destination: '/inventario', message: `${attention.length} artículo${attention.length === 1 ? '' : 's'} requiere${attention.length === 1 ? '' : 'n'} revisión de stock.` })
  if (role === 'administrador') {
    const today = dateOnly(referenceDate)
    const todayTime = new Date(`${today}T00:00:00Z`).getTime()
    const expirationAlerts = []
    ;(data.ingredients || []).forEach((item) => {
      ;(item.lots || []).forEach((lot) => {
        if (!lot.expirationDate || Number(lot.remainingQuantity) <= 0) return
        const expirationDate = dateOnly(lot.expirationDate)
        const expirationTime = new Date(`${expirationDate}T00:00:00Z`).getTime()
        if (!Number.isFinite(expirationTime)) return
        const days = Math.floor((expirationTime - todayTime) / (24 * 60 * 60 * 1000))
        if (days < 0) expirationAlerts.push({ type: 'vencido', priority: 1, itemId: item.id, lotId: lot.id, expirationDate, destination: '/inventario', message: `${item.name} · Caducó el ${formatDate(expirationDate)} · ${formatInventoryQuantity(item, lot.remainingQuantity)} restantes.` })
        else if (days <= 7) expirationAlerts.push({ type: 'vencimiento', priority: 1, itemId: item.id, lotId: lot.id, expirationDate, destination: '/inventario', message: `${item.name} · Caduca el ${formatDate(expirationDate)} · ${formatInventoryQuantity(item, lot.remainingQuantity)} restantes.` })
      })
    })
    expirationAlerts.sort((left, right) => (left.expirationDate.localeCompare(right.expirationDate)) || String(left.lotId).localeCompare(String(right.lotId)))
    alerts.push(...expirationAlerts)

    if (data.recipesLoaded !== false && data.recipes !== null) {
      const recipes = data.recipes || {}
      const incomplete = (data.products || []).filter((product) => {
        if (product.archived) return false
        if (product.hasCompleteRecipe === true) return false
        if (product.hasCompleteRecipe === false) return true
        return !recipes[product.id]?.length
      })
      if (incomplete.length) alerts.push({ type: 'receta', priority: 3, count: incomplete.length, destination: '/recetas', message: `${incomplete.length} producto${incomplete.length === 1 ? '' : 's'} no tiene${incomplete.length === 1 ? '' : 'n'} receta completa.` })
    }
  }
  return alerts
}
