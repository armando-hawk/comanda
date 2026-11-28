import { api, ApiError } from '../services/api'
import { getOrderTotals } from '../utils/orders'

function emptyData() { return { products: [], categories: [], categoryRecords: [], ingredients: [], movements: [], recipes: {}, recipesLoaded: false, orders: [], users: [], settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3, banner: 'turno' }, shift: null, kitchen: { active: [], pending: [], completed: [] }, replenishments: [] } }

function normalizeRecipes(rows = []) { return rows.reduce((recipes, row) => { recipes[row.productId] ||= []; recipes[row.productId].push({ itemId: row.itemId, quantity: row.quantity, unit: row.unit }); return recipes }, {}) }

function normalizeOrders(rows = []) { return rows.map((order) => ({ ...order, number: String(order.number), subtotal: order.subtotalMinor / 100, discount: order.discountMinor / 100, discountPercent: order.discountPercent ?? null, total: order.totalMinor / 100, createdAt: order.createdAt, paymentStatus: order.paymentStatus, consumptionApplied: order.consumptionApplied })) }

function normalizeKitchenQueue(queue = {}) {
  const normalize = (order) => ({ ...order, number: String(order.number ?? ''), createdAt: order.createdAt ?? order.created_at ?? null, paymentStatus: order.paymentStatus ?? order.payment_status, consumptionApplied: order.consumptionApplied ?? order.consumption_applied, items: Array.isArray(order.items) ? order.items : [] })
  return { active: (queue.active || []).map(normalize), pending: (queue.pending || []).map(normalize), completed: (queue.completed || []).map(normalize) }
}

export function createApiStore(apiClient = api) {
  // El store adapta respuestas de la API al modelo que consumen los módulos React.
  let state = { status: 'loading', user: null, data: emptyData(), toast: null }
  const listeners = new Set()
  const emit = () => listeners.forEach((listener) => listener(state))
  let notificationSequence = 0
  const notify = (message, type = 'success') => { notificationSequence += 1; state = { ...state, toast: { id: notificationSequence, message, type } }; emit() }
  const loadOperationalData = async (role) => {
    if (role === 'cocina') {
      const [products, inventory, recipes, settings, orders] = await Promise.all([apiClient.products(), apiClient.inventory(), apiClient.recipes(), apiClient.settings(), apiClient.orders()])
      const next = emptyData(); next.products = products.products.map((product) => ({ ...product, price: product.priceMinor / 100 })); next.ingredients = inventory.items.map((item) => ({ ...item, unit: item.baseUnit, stock: item.currentStock, minStock: item.minimumStock })); next.recipes = normalizeRecipes(recipes.recipes); next.recipesLoaded = true; next.settings = settings.settings; next.orders = normalizeOrders(orders.orders); return next
    }
    const recipesRequest = role === 'cajero' ? Promise.resolve({ recipes: [] }) : apiClient.recipes()
    const [categories, products, inventory, movements, recipes, settings, orders] = await Promise.all([apiClient.categories(), apiClient.products(), apiClient.inventory(), apiClient.movements(), recipesRequest, apiClient.settings(), apiClient.orders()])
    const next = emptyData(); next.categoryRecords = categories.categories; next.categories = categories.categories.map((category) => category.name); next.products = products.products.map((product) => ({ ...product, price: product.priceMinor / 100 })); next.ingredients = inventory.items.map((item) => ({ ...item, unit: item.baseUnit, stock: item.currentStock, minStock: item.minimumStock })); next.movements = movements.movements; next.recipes = normalizeRecipes(recipes.recipes); next.recipesLoaded = role !== 'cajero'; next.settings = settings.settings; next.orders = normalizeOrders(orders.orders); return next
  }
  const refresh = async () => {
    // Se consulta primero la sesión; sólo una sesión válida puede cargar datos operativos.
    try {
      const session = await apiClient.me()
      if (!session.user) { state = { status: 'unauthenticated', user: null, data: emptyData(), toast: null }; emit(); return state }
      await apiClient.loadCsrf?.(); const data = await loadOperationalData(session.user.role);
      let users = []; let shifts = null; let kitchen = { active: [], pending: [], completed: [] }; let replenishments = []
      if (session.user.role === 'administrador') { const [userData, shiftData] = await Promise.all([apiClient.users(), apiClient.allShifts()]); users = userData.users; shifts = shiftData.shifts; replenishments = (await apiClient.replenishments()).requests }
      if (session.user.role === 'cajero') { const mine = (await apiClient.shifts()).shift; shifts = mine ? { ...mine, active: mine.status === 'activo', startedAt: mine.startsAt } : null; replenishments = (await apiClient.replenishments()).requests }
      if (session.user.role === 'cocina' || session.user.role === 'administrador') kitchen = normalizeKitchenQueue((await apiClient.kitchenQueue()).queue)
      data.users = users; data.shift = shifts; data.kitchen = kitchen; data.replenishments = replenishments; state = { status: 'ready', user: session.user, data, toast: null }; emit(); return state
    } catch (error) { if (error instanceof ApiError && error.status === 401) { state = { status: 'unauthenticated', user: null, data: emptyData(), toast: null }; emit(); return state } state = { ...state, status: 'error', error: error.message }; emit(); return state }
  }
  const errorMessage = (error) => {
    const failures = error?.details?.failures || (Array.isArray(error?.details) ? error.details : [])
    if (!failures.length) return error.message
    const first = failures[0]
    return `${error.message} ${first.limitingItem || first.itemName}: máximo ${first.maxPreparable} ${first.unit}; solicitado ${first.requestedQuantity} ${first.unit}.`
  }
  const action = async (operation, successMessage) => { try { const result = await operation(); await refresh(); if (successMessage) notify(successMessage); return result } catch (error) { if (error instanceof ApiError && error.status === 401) await refresh(); notify(errorMessage(error), 'error'); return null } }
  return {
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) }, getState() { return state }, refresh, notify,
    login(credentials) { return action(() => apiClient.login(credentials), null) }, logout() { return action(() => apiClient.logout(), null) },
    addCategory(name) { return action(() => apiClient.createCategory(name), 'Categoría creada.') },
    addProduct(product) { const category = state.data.categoryRecords.find((item) => item.id === product.categoryId || item.name === product.category); return action(() => apiClient.createProduct({ ...product, priceMinor: Math.round(product.price * 100), categoryId: category?.id || product.categoryId }), 'Producto creado correctamente.') },
    updateProduct(product) { const category = state.data.categoryRecords.find((item) => item.id === product.categoryId || item.name === product.category); return action(() => apiClient.updateProduct(product.id, { ...product, priceMinor: Math.round(product.price * 100), categoryId: category?.id || product.categoryId }), 'Producto actualizado.') },
    archiveProduct(id) { return action(() => apiClient.archiveProduct(id), 'Producto archivado.') },
    updateCategory(previous, next) { const category = state.data.categoryRecords.find((item) => item.name === previous); return action(() => apiClient.updateCategory(category?.id || previous, next), 'Categoría actualizada.') },
    deleteCategory(name) { const category = state.data.categoryRecords.find((item) => item.name === name); return action(() => apiClient.deleteCategory(category?.id || name), 'Categoría eliminada.') },
    saveRecipe(productId, lines) { return action(() => apiClient.saveRecipe({ productId, lines }), 'Receta guardada.') },
    createInventoryItem(item) { return action(() => apiClient.createInventoryItem(item), 'Artículo creado correctamente.') },
    updateInventoryItem(id, item) { return action(() => apiClient.updateInventoryItem(id, item), 'Artículo actualizado.') },
    addMovement(movement) { return action(() => apiClient.addMovement(movement), 'Movimiento registrado.') },
    createOrder(items, notes, discountPercent = 0) { return action(() => apiClient.createOrder({ items, notes, discountPercent }), 'Orden creada.') },
    confirmOrder(orderId) { return action(() => apiClient.confirmOrder(orderId), 'Orden confirmada y enviada a cocina.') },
    registerPayment(orderId, method) { return action(() => apiClient.registerPayment(orderId, { method }), 'Pago registrado.') },
    closeOrder(orderId) { return action(() => apiClient.closeOrder(orderId), 'Orden cerrada.') },
    modifyOrder(orderId, amendment) { return action(() => apiClient.modifyOrder(orderId, amendment), 'Orden modificada.') },
    cancelOrder(orderId, amendment) { return action(() => apiClient.cancelOrder(orderId, amendment), 'Orden cancelada.') },
    startKitchenOrder(orderId) { return action(() => apiClient.kitchenStart(orderId), 'Orden enviada a preparación.') },
    updateOrderStatus(orderId, status) { return action(() => status === 'en_preparacion' ? apiClient.kitchenStart(orderId) : apiClient.kitchenStatus(orderId, status), 'Estado actualizado.') },
    createUser(user) { return action(() => apiClient.createUser(user), 'Usuario creado.') },
    deactivateUser(id) { return action(() => apiClient.deactivateUser(id), 'Usuario desactivado.') },
    createShift(shift) { return action(() => apiClient.createShift(shift), 'Turno autorizado.') },
    activateShift(id) { return action(() => apiClient.activateShift(id), 'Turno activado.') },
    closeShift(id) { return action(() => apiClient.closeShift(id), 'Turno cerrado.') },
    updateSettings(settings) { return action(() => apiClient.updateSettings(settings), 'Configuración actualizada.') },
    reviewReplenishment(id, status) { return action(() => apiClient.reviewReplenishment(id, status), 'Solicitud actualizada.') },
    createReplenishment(requestData) { return action(() => apiClient.createReplenishment(requestData), 'Solicitud enviada.') },
    exportDatabaseReport() { return apiClient.downloadDatabaseReport() },
    startShift() { return notify('El turno debe ser autorizado por Administración.', 'error') }, endShift() { return notify('El turno debe cerrarse desde Administración.', 'error') },
    getOrderTotals,
  }
}
