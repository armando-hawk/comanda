import { convertUnit } from './conversions'

export function getStockByItem(items, movements = []) {
  if (items.some((item) => typeof item.stock === 'number')) return Object.fromEntries(items.map((item) => [item.id, item.stock]))
  const stock = Object.fromEntries(items.map((item) => [item.id, item.stock]))
  movements.forEach((movement) => {
    if (!(movement.itemId in stock)) return
    const baseUnit = items.find((item) => item.id === movement.itemId)?.unit
    const amount = convertUnit(movement.quantity, movement.unit, baseUnit)
    stock[movement.itemId] += movement.type === 'entrada' ? amount : -amount
  })
  return stock
}

export function calculateOrderConsumption(orderItems, recipes) {
  const grouped = new Map()
  orderItems.forEach((orderItem) => {
    ;(recipes[orderItem.productId] || []).forEach((line) => {
      const current = grouped.get(line.itemId) || { itemId: line.itemId, quantity: 0, unit: line.unit }
      current.quantity += line.quantity * orderItem.quantity
      grouped.set(line.itemId, current)
    })
  })
  return [...grouped.values()]
}

export function hasConsumptionBeenApplied(order, movements = []) {
  return Boolean(order.consumptionApplied) || movements.some((movement) => movement.orderId === order.id)
}

export function hasEnoughStock(stockValue, quantity, unit) {
  return typeof stockValue === 'number' && stockValue >= quantity && unit !== undefined
}

export function getLowStockItems(items, movements) {
  const stock = getStockByItem(items, movements)
  return items.filter((item) => stock[item.id] <= item.minStock).map((item) => ({ ...item, currentStock: stock[item.id] }))
}

export function getStockStatus(current, minimum) {
  if (current < 0) return 'inconsistente'
  if (current === 0) return 'agotado'
  if (current <= minimum) return 'reponer'
  return 'normal'
}

export function getInventoryStatus(item, currentStock) {
  return { ...item, currentStock, status: getStockStatus(currentStock, item.minStock ?? 0) }
}
