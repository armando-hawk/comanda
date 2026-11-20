import { describe, expect, it, vi } from 'vitest'
import { createApiStore } from './apiStore'

describe('store API autenticado', () => {
  it('restaura sesión y normaliza precios de minor units', async () => {
    const client = { me: vi.fn().mockResolvedValue({ user: { id: 'u1', role: 'cajero' } }), loadCsrf: vi.fn(), categories: vi.fn().mockResolvedValue({ categories: [{ name: 'Bebidas' }] }), products: vi.fn().mockResolvedValue({ products: [{ id: 'p1', name: 'Agua', priceMinor: 2850, category: 'Bebidas' }] }), inventory: vi.fn().mockResolvedValue({ items: [] }), movements: vi.fn().mockResolvedValue({ movements: [] }), recipes: vi.fn().mockResolvedValue({ recipes: [] }), settings: vi.fn().mockResolvedValue({ settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 2 } }), orders: vi.fn().mockResolvedValue({ orders: [] }), shifts: vi.fn().mockResolvedValue({ shift: null }), replenishments: vi.fn().mockResolvedValue({ requests: [] }) }
    const store = createApiStore(client); await store.refresh()
    expect(store.getState().status).toBe('ready'); expect(store.getState().data.products[0].price).toBe(28.5); expect(client.loadCsrf).toHaveBeenCalled()
  })
})
