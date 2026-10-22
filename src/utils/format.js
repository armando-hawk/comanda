export function formatCurrency(value) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(value)
}

export function formatQuantity(value, unit) {
  return `${new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(value)} ${unit}`
}

export function getOrderTotal(order) {
  return order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
}
