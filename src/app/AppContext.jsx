import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { demoData } from '../mocks/demoData'
import { loadData, saveData, clearData } from '../services/repository'
import { calculateOrderConsumption, getStockByItem, hasConsumptionBeenApplied, hasEnoughStock } from '../utils/inventory'

const AppContext = createContext(null)

const initialData = () => loadData(demoData)

export function AppProvider({ children }) {
  const [data, setData] = useState(initialData)
  const [role, setRole] = useState('Administrador')
  const [toast, setToast] = useState(null)

  const persist = useCallback((updater) => {
    setData((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater
      saveData(next)
      return next
    })
  }, [])

  const notify = useCallback((message, type = 'success') => setToast({ message, type }), [])
  const clearToast = useCallback(() => setToast(null), [])

  const addProduct = useCallback((product) => {
    persist((current) => ({ ...current, products: [...current.products, { ...product, id: `product-${Date.now()}` }] }))
    notify('Producto creado correctamente.')
  }, [notify, persist])

  const updateProduct = useCallback((product) => {
    persist((current) => ({ ...current, products: current.products.map((item) => item.id === product.id ? product : item) }))
    notify('Producto actualizado.')
  }, [notify, persist])

  const saveRecipe = useCallback((productId, lines) => {
    persist((current) => ({
      ...current,
      recipes: { ...current.recipes, [productId]: lines },
    }))
    notify('Receta guardada. El consumo se aplicará al confirmar un pedido.')
  }, [notify, persist])

  const addMovement = useCallback((movement) => {
    persist((current) => ({
      ...current,
      movements: [...current.movements, { ...movement, id: `movement-${Date.now()}`, createdAt: new Date().toISOString() }],
    }))
    notify(movement.type === 'entrada' ? 'Entrada registrada.' : 'Salida registrada.')
  }, [notify, persist])

  const createOrder = useCallback((items, notes) => {
    const order = {
      id: `order-${Date.now()}`,
      number: String(1000 + data.orders.length + 1),
      items,
      notes,
      status: 'pendiente',
      paymentStatus: 'pendiente',
      consumptionApplied: false,
      createdAt: new Date().toISOString(),
    }
    persist((current) => ({ ...current, orders: [order, ...current.orders] }))
    notify(`Orden #${order.number} creada. Confírmala para enviarla a cocina.`)
    return order
  }, [data.orders.length, notify, persist])

  const confirmOrder = useCallback((orderId) => {
    let result = { ok: false, message: 'No se encontró la orden.' }
    persist((current) => {
      const order = current.orders.find((item) => item.id === orderId)
      if (!order) return current
      if (hasConsumptionBeenApplied(order, current.movements)) {
        result = { ok: true, message: 'La orden ya tenía el consumo aplicado.' }
        return current
      }
      const consumption = calculateOrderConsumption(order.items, current.recipes)
      const stock = getStockByItem(current.ingredients, current.movements)
      const insufficient = consumption.find((line) => !hasEnoughStock(stock[line.itemId], line.quantity, line.unit))
      if (insufficient) {
        result = { ok: false, message: `Stock insuficiente para ${insufficient.name}. Registra una entrada antes de confirmar.` }
        return current
      }
      const newMovements = consumption.map((line) => ({
        id: `movement-order-${order.id}-${line.itemId}`,
        itemId: line.itemId,
        type: 'salida',
        quantity: line.quantity,
        unit: line.unit,
        reason: `Consumo de orden #${order.number}`,
        orderId: order.id,
        createdAt: new Date().toISOString(),
      }))
      result = { ok: true, message: `Orden #${order.number} confirmada y enviada a cocina.` }
      return {
        ...current,
        movements: [...current.movements, ...newMovements],
        orders: current.orders.map((item) => item.id === orderId ? { ...item, status: 'en_preparacion', consumptionApplied: true } : item),
      }
    })
    notify(result.message, result.ok ? 'success' : 'error')
    return result.ok
  }, [notify, persist])

  const updateOrderStatus = useCallback((orderId, status) => {
    persist((current) => ({ ...current, orders: current.orders.map((item) => item.id === orderId ? { ...item, status } : item) }))
    notify(`La orden cambió a ${status.replace('_', ' ')}.`)
  }, [notify, persist])

  const registerPayment = useCallback((orderId, method) => {
    persist((current) => ({
      ...current,
      orders: current.orders.map((item) => item.id === orderId ? { ...item, paymentStatus: 'pagado', paymentMethod: method } : item),
    }))
    notify('Pago registrado de forma simulada.')
  }, [notify, persist])

  const closeOrder = useCallback((orderId) => {
    persist((current) => ({ ...current, orders: current.orders.map((item) => item.id === orderId ? { ...item, status: 'cerrado' } : item) }))
    notify('Orden cerrada correctamente.')
  }, [notify, persist])

  const restoreDemo = useCallback(() => {
    const clean = clearData(demoData)
    setData(clean)
    notify('Datos de demostración restaurados.')
  }, [notify])

  const value = useMemo(() => ({
    data, role, setRole, toast, clearToast, notify,
    addProduct, updateProduct, saveRecipe, addMovement,
    createOrder, confirmOrder, updateOrderStatus, registerPayment, closeOrder, restoreDemo,
  }), [addMovement, addProduct, closeOrder, confirmOrder, createOrder, data, notify, registerPayment, restoreDemo, role, saveRecipe, updateOrderStatus, updateProduct, toast, clearToast])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp debe usarse dentro de AppProvider')
  return context
}
