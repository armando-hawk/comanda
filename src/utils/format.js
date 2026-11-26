export function formatCurrency(value) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(value)
}

export function formatQuantity(value, unit) {
  return `${new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(value)} ${unit}`
}

export function formatInventoryQuantity(item, value) {
  const unit = item?.unit || item?.baseUnit
  if (unit === 'pza' || unit === 'pieza') {
    const label = Math.abs(Number(value)) === 1 ? (item.countLabelSingular || 'pieza') : (item.countLabelPlural || 'piezas')
    return formatQuantity(value, label)
  }
  return formatQuantity(value, unit)
}

export function formatTime(value) {
  return new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

export function getOrderTotal(order) {
  return order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
}
