import { vi } from 'vitest'

export function apiFixture({ user = { id: 'u1', name: 'Ana', role: 'administrador' }, data = {} } = {}) {
  const defaults = { categories: [], products: [], items: [], movements: [], recipes: [], settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3, banner: 'turno' }, orders: [], users: [], shifts: [], requests: [], queue: { active: [], pending: [], completed: [] } }
  const value = { ...defaults, ...data }
  return {
    me: vi.fn().mockResolvedValue({ user }), loadCsrf: vi.fn(),
    categories: vi.fn().mockResolvedValue({ categories: value.categories }), products: vi.fn().mockResolvedValue({ products: value.products }), inventory: vi.fn().mockResolvedValue({ items: value.items }), movements: vi.fn().mockResolvedValue({ movements: value.movements }), recipes: vi.fn().mockResolvedValue({ recipes: value.recipes }), settings: vi.fn().mockResolvedValue({ settings: value.settings }), orders: vi.fn().mockResolvedValue({ orders: value.orders }), users: vi.fn().mockResolvedValue({ users: value.users }), allShifts: vi.fn().mockResolvedValue({ shifts: value.shifts }), shifts: vi.fn().mockResolvedValue({ shift: value.shift || null }), replenishments: vi.fn().mockResolvedValue({ requests: value.requests }), kitchenQueue: vi.fn().mockResolvedValue({ queue: value.queue }),
    createCategory: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(), archiveProduct: vi.fn(), updateCategory: vi.fn(), deleteCategory: vi.fn(), saveRecipe: vi.fn(), createInventoryItem: vi.fn(), updateInventoryItem: vi.fn(), addMovement: vi.fn(), createOrder: vi.fn(), confirmOrder: vi.fn(), modifyOrder: vi.fn(), cancelOrder: vi.fn(), registerPayment: vi.fn(), closeOrder: vi.fn(), kitchenStart: vi.fn(), kitchenStatus: vi.fn(), createUser: vi.fn(), deactivateUser: vi.fn(), createShift: vi.fn(), activateShift: vi.fn(), closeShift: vi.fn(), updateSettings: vi.fn(), reviewReplenishment: vi.fn(), createReplenishment: vi.fn(), downloadDatabaseReport: vi.fn().mockResolvedValue({ blob: new Blob(['pdf']), filename: 'comanda-reporte-datos.pdf' }), login: vi.fn(), logout: vi.fn(),
  }
}
