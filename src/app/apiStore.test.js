import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../services/api'
import { createApiStore } from './apiStore'

describe('store API autenticado', () => {
  it('restaura sesión y normaliza precios de minor units', async () => {
    const client = { me: vi.fn().mockResolvedValue({ user: { id: 'u1', role: 'cajero' } }), loadCsrf: vi.fn(), categories: vi.fn().mockResolvedValue({ categories: [{ name: 'Bebidas' }] }), products: vi.fn().mockResolvedValue({ products: [{ id: 'p1', name: 'Agua', priceMinor: 2850, category: 'Bebidas' }] }), inventory: vi.fn().mockResolvedValue({ items: [] }), movements: vi.fn().mockResolvedValue({ movements: [] }), recipes: vi.fn().mockResolvedValue({ recipes: [] }), settings: vi.fn().mockResolvedValue({ settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 2 } }), orders: vi.fn().mockResolvedValue({ orders: [] }), shifts: vi.fn().mockResolvedValue({ shift: null }), replenishments: vi.fn().mockResolvedValue({ requests: [] }) }
    const store = createApiStore(client); await store.refresh()
    expect(store.getState().status).toBe('ready'); expect(store.getState().data.products[0].price).toBe(28.5); expect(client.loadCsrf).toHaveBeenCalled()
  })

  it('mantiene la sesión del cajero aunque recetas sea una ruta no autorizada para ese rol', async () => {
    const client = {
      me: vi.fn().mockResolvedValue({ user: { id: 'u1', role: 'cajero', name: 'Cajero' } }), loadCsrf: vi.fn(),
      categories: vi.fn().mockResolvedValue({ categories: [] }), products: vi.fn().mockResolvedValue({ products: [] }),
      inventory: vi.fn().mockResolvedValue({ items: [] }), movements: vi.fn().mockResolvedValue({ movements: [] }),
      recipes: vi.fn().mockRejectedValue(new ApiError('No tienes permisos.', 403, 'FORBIDDEN')),
      settings: vi.fn().mockResolvedValue({ settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3 } }), orders: vi.fn().mockResolvedValue({ orders: [] }),
      shifts: vi.fn().mockResolvedValue({ shift: null }), replenishments: vi.fn().mockResolvedValue({ requests: [] }),
    }

    const store = createApiStore(client)
    await store.refresh()

    expect(store.getState().status).toBe('ready')
    expect(store.getState().user.role).toBe('cajero')
    expect(store.getState().data.recipes).toEqual({})
    expect(client.recipes).not.toHaveBeenCalled()
  })

  it('expone la descarga administrativa sin refrescar ni mutar los datos', async () => {
    const result = { blob: new Blob(['pdf']), filename: 'reporte.pdf' }
    const client = { downloadDatabaseReport: vi.fn().mockResolvedValue(result) }
    const store = createApiStore(client)
    await expect(store.exportDatabaseReport()).resolves.toEqual(result)
    expect(client.downloadDatabaseReport).toHaveBeenCalledOnce()
  })
})
