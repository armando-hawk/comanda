const API_BASE = globalThis.__COMANDA_API_BASE__ || '/api'
let csrfToken = null

export class ApiError extends Error {
  constructor(message, status, code, details) { super(message); this.status = status; this.code = code; this.details = details }
}

async function request(path, options = {}, retryCsrf = true) {
  // Todas las solicitudes llevan cookies de sesión y reintentan una mutación si el token CSRF expiró.
  const method = options.method || 'GET'
  const headers = { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) headers['x-csrf-token'] = csrfToken
  const response = await fetch(`${API_BASE}${path}`, { credentials: 'include', ...options, headers })
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    if (response.status === 403 && payload.error?.code === 'CSRF_INVALID' && retryCsrf && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      csrfToken = null
      await loadCsrf()
      return request(path, options, false)
    }
    throw new ApiError(payload.error?.message || 'No se pudo completar la solicitud.', response.status, payload.error?.code, payload.error?.details)
  }
  return response.status === 204 ? null : response.json()
}

function responseFilename(response, fallback) {
  const disposition = response.headers.get('content-disposition') || ''
  const match = disposition.match(/filename="?([^";]+)"?/i)
  return match?.[1] || fallback
}

async function download(path, fallbackFilename) {
  // Las exportaciones se reciben como Blob para descargarse sin crear archivos en el servidor.
  const response = await fetch(`${API_BASE}${path}`, { credentials: 'include' })
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new ApiError(payload.error?.message || 'No se pudo descargar el reporte.', response.status, payload.error?.code, payload.error?.details)
  }
  return { blob: await response.blob(), filename: responseFilename(response, fallbackFilename) }
}

export async function loadCsrf() { const result = await request('/auth/csrf'); csrfToken = result.csrfToken; return csrfToken }
export const api = {
  me: () => request('/auth/me'),
  login: async (credentials) => { const result = await request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }); csrfToken = null; await loadCsrf(); return result },
  logout: () => request('/auth/logout', { method: 'POST' }),
  categories: () => request('/catalog/categories'),
  products: () => request('/catalog/products'),
  createCategory: (name) => request('/catalog/categories', { method: 'POST', body: JSON.stringify({ name }) }),
  updateCategory: (id, name) => request(`/catalog/categories/${id}`, { method: 'PUT', body: JSON.stringify({ name }) }),
  deleteCategory: (id) => request(`/catalog/categories/${id}`, { method: 'DELETE' }),
  createProduct: (product) => request('/catalog/products', { method: 'POST', body: JSON.stringify(product) }),
  updateProduct: (id, product) => request(`/catalog/products/${id}`, { method: 'PUT', body: JSON.stringify(product) }),
  archiveProduct: (id) => request(`/catalog/products/${id}`, { method: 'DELETE', body: '{}' }),
  inventory: () => request('/inventory'),
  movements: () => request('/inventory/movements'),
  createInventoryItem: (item) => request('/inventory/items', { method: 'POST', body: JSON.stringify(item) }),
  updateInventoryItem: (id, item) => request(`/inventory/items/${id}`, { method: 'PUT', body: JSON.stringify(item) }),
  addMovement: (movement) => request('/inventory/movements', { method: 'POST', body: JSON.stringify(movement) }),
  recipes: () => request('/recipes'),
  saveRecipe: (recipe) => request('/recipes', { method: 'POST', body: JSON.stringify(recipe) }),
  settings: () => request('/settings'),
  orders: () => request('/orders'),
  kitchenQueue: () => request('/kitchen/queue'),
  shifts: () => request('/shifts/mine'),
  users: () => request('/users'),
  createUser: (user) => request('/users', { method: 'POST', body: JSON.stringify(user) }),
  deactivateUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),
  allShifts: () => request('/shifts'),
  createShift: (shift) => request('/shifts', { method: 'POST', body: JSON.stringify(shift) }),
  activateShift: (id) => request(`/shifts/${id}/activate`, { method: 'POST', body: '{}' }),
  closeShift: (id) => request(`/shifts/${id}/close`, { method: 'POST', body: '{}' }),
  updateSettings: (settings) => request('/settings', { method: 'PUT', body: JSON.stringify(settings) }),
  replenishments: () => request('/replenishment'),
  createOrder: (order) => request('/orders', { method: 'POST', body: JSON.stringify(order) }),
  confirmOrder: (id) => request(`/orders/${id}/confirm`, { method: 'POST', body: '{}' }),
  modifyOrder: (id, amendment) => request(`/orders/${id}`, { method: 'PUT', body: JSON.stringify(amendment) }),
  cancelOrder: (id, amendment) => request(`/orders/${id}/cancel`, { method: 'POST', body: JSON.stringify(amendment) }),
  closeOrder: (id) => request(`/orders/${id}/close`, { method: 'POST', body: '{}' }),
  registerPayment: (id, payment) => request(`/orders/${id}/payment`, { method: 'POST', body: JSON.stringify(payment) }),
  kitchenStart: (id) => request(`/kitchen/orders/${id}/start`, { method: 'POST', body: '{}' }),
  kitchenStatus: (id, status) => request(`/kitchen/orders/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }),
  kitchenReopen: (id) => request(`/kitchen/orders/${id}/reopen`, { method: 'POST', body: '{}' }),
  kitchenQueue: () => request('/kitchen/queue'),
  createReplenishment: (requestData) => request('/replenishment', { method: 'POST', body: JSON.stringify(requestData) }),
  reviewReplenishment: (id, status) => request(`/replenishment/${id}/review`, { method: 'POST', body: JSON.stringify({ status }) }),
  downloadDatabaseReport: () => download('/reports/database.pdf', 'comanda-reporte-datos.pdf'),
}
