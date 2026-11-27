export function getOrderSubtotal(items = []) {
  return items.reduce((sum, item) => sum + Math.max(0, Number(item.price) || 0) * Math.max(0, Number(item.quantity) || 0), 0)
}

export function calculateDiscount(subtotal, discount) {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0)
  const percent = Math.min(100, Math.max(0, Number(discount) || 0))
  return Math.round(safeSubtotal * percent) / 100
}

export function getOrderTotals(items = [], discount = 0) {
  const subtotal = getOrderSubtotal(items)
  const appliedDiscount = calculateDiscount(subtotal, discount)
  return { subtotal, discount: appliedDiscount, total: subtotal - appliedDiscount }
}
