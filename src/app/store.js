import { demoData } from '../mocks/demoData'
import { clearData, loadData, saveData } from '../services/repository'
import { calculateOrderConsumption, getStockByItem, hasConsumptionBeenApplied, hasEnoughStock } from '../utils/inventory'

export function createStore() {
  let state = { data: loadData(demoData), role: 'Administrador', toast: null }
  const listeners = new Set()
  function emit() { listeners.forEach((listener) => listener(state)) }
  function updateData(updater) { state = { ...state, data: typeof updater === 'function' ? updater(state.data) : updater }; saveData(state.data); emit() }
  function notify(message, type = 'success') { state = { ...state, toast: { message, type } }; emit(); window.setTimeout(() => { if (state.toast?.message === message) { state = { ...state, toast: null }; emit() } }, 4200) }
  const actions = {
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
    getState() { return state },
    setRole(role) { state = { ...state, role }; emit() },
    notify,
    addProduct(product) { updateData((data) => ({ ...data, products: [...data.products, { ...product, id: `product-${Date.now()}` }] })); notify('Producto creado correctamente.') },
    updateProduct(product) { updateData((data) => ({ ...data, products: data.products.map((item) => item.id === product.id ? product : item) })); notify('Producto actualizado.') },
    saveRecipe(productId, lines) { updateData((data) => ({ ...data, recipes: { ...data.recipes, [productId]: lines } })); notify('Receta guardada.') },
    addMovement(movement) { updateData((data) => ({ ...data, movements: [...data.movements, { ...movement, id: `movement-${Date.now()}`, createdAt: new Date().toISOString() }] })); notify(movement.type === 'entrada' ? 'Entrada registrada.' : 'Salida registrada.') },
    createOrder(items, notes) { const order = { id: `order-${Date.now()}`, number: String(1000 + state.data.orders.length + 1), items, notes, status: 'pendiente', paymentStatus: 'pendiente', consumptionApplied: false, createdAt: new Date().toISOString() }; updateData((data) => ({ ...data, orders: [order, ...data.orders] })); notify(`Orden #${order.number} creada. Confírmala para enviarla a cocina.`); return order },
    confirmOrder(orderId) {
      let result = { ok: false, message: 'No se encontró la orden.' }
      updateData((data) => {
        const order = data.orders.find((item) => item.id === orderId)
        if (!order) return data
        if (hasConsumptionBeenApplied(order, data.movements)) { result = { ok: true, message: 'La orden ya tenía el consumo aplicado.' }; return data }
        const consumption = calculateOrderConsumption(order.items, data.recipes)
        const stock = getStockByItem(data.ingredients, data.movements)
        const insufficient = consumption.find((line) => !hasEnoughStock(stock[line.itemId], line.quantity, line.unit))
        if (insufficient) { const item = data.ingredients.find((entry) => entry.id === insufficient.itemId); result = { ok: false, message: `Stock insuficiente para ${item?.name || insufficient.itemId}. Registra una entrada antes de confirmar.` }; return data }
        const movements = consumption.map((line) => ({ id: `movement-order-${order.id}-${line.itemId}`, itemId: line.itemId, type: 'salida', quantity: line.quantity, unit: line.unit, reason: `Consumo de orden #${order.number}`, orderId: order.id, createdAt: new Date().toISOString() }))
        result = { ok: true, message: `Orden #${order.number} confirmada y enviada a cocina.` }
        return { ...data, movements: [...data.movements, ...movements], orders: data.orders.map((item) => item.id === orderId ? { ...item, status: 'en_preparacion', consumptionApplied: true } : item) }
      })
      notify(result.message, result.ok ? 'success' : 'error'); return result.ok
    },
    updateOrderStatus(orderId, status) { updateData((data) => ({ ...data, orders: data.orders.map((item) => item.id === orderId ? { ...item, status } : item) })); notify(`La orden cambió a ${status.replace('_', ' ')}.`) },
    registerPayment(orderId, method) { updateData((data) => ({ ...data, orders: data.orders.map((item) => item.id === orderId ? { ...item, paymentStatus: 'pagado', paymentMethod: method } : item) })); notify('Pago registrado de forma simulada.') },
    closeOrder(orderId) { updateData((data) => ({ ...data, orders: data.orders.map((item) => item.id === orderId ? { ...item, status: 'cerrado' } : item) })); notify('Orden cerrada correctamente.') },
    restoreDemo() { state = { ...state, data: clearData(demoData) }; emit(); notify('Datos de demostración restaurados.') },
  }
  return actions
}
