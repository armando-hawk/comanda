import { beforeEach, describe, expect, it } from 'vitest'
import { createStore } from './store'

function installStorage() {
  const values = new Map()
  globalThis.window = {
    setTimeout,
    localStorage: {
      getItem: (key) => values.get(key) || null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  }
}

describe('flujo de aplicación vanilla', () => {
  beforeEach(() => installStorage())

  it('crea y edita productos, y configura una receta', () => {
    const store = createStore()
    store.addProduct({ name: 'Ensalada', category: 'Acompañamientos', price: 80, available: true, description: 'Verde', color: '#eef2ff' })
    const product = store.getState().data.products.at(-1)
    expect(product.name).toBe('Ensalada')
    store.updateProduct({ ...product, price: 90 })
    store.saveRecipe(product.id, [{ itemId: 'item-lechuga', quantity: 80, unit: 'g' }])
    expect(store.getState().data.products.at(-1).price).toBe(90)
    expect(store.getState().data.recipes[product.id][0].quantity).toBe(80)
  })

  it('crea, confirma y descuenta una orden una sola vez', () => {
    const store = createStore()
    const order = store.createOrder([{ productId: 'product-burger', name: 'Hamburguesa de la casa', quantity: 2, price: 145 }], '')
    expect(store.confirmOrder(order.id)).toBe(true)
    const afterFirstConfirmation = store.getState().data.movements.filter((movement) => movement.orderId === order.id)
    expect(afterFirstConfirmation.find((movement) => movement.itemId === 'item-carne').quantity).toBe(360)
    store.confirmOrder(order.id)
    expect(store.getState().data.movements.filter((movement) => movement.orderId === order.id)).toHaveLength(afterFirstConfirmation.length)
  })

  it('actualiza cocina, registra pago y cierra la orden', () => {
    const store = createStore()
    const order = store.createOrder([{ productId: 'product-agua', name: 'Agua embotellada', quantity: 1, price: 28 }], '')
    store.confirmOrder(order.id)
    store.updateOrderStatus(order.id, 'listo')
    store.registerPayment(order.id, 'Tarjeta')
    store.closeOrder(order.id)
    const result = store.getState().data.orders.find((item) => item.id === order.id)
    expect(result.status).toBe('cerrado')
    expect(result.paymentStatus).toBe('pagado')
  })

  it('persiste cambios y restaura la demo', () => {
    const first = createStore()
    first.addMovement({ itemId: 'item-pollo', type: 'entrada', quantity: 500, unit: 'g', reason: 'Prueba' })
    const second = createStore()
    expect(second.getState().data.movements.some((movement) => movement.reason === 'Prueba')).toBe(true)
    second.restoreDemo()
    expect(createStore().getState().data.movements.some((movement) => movement.reason === 'Prueba')).toBe(false)
  })
})
