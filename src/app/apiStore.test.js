import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../services/api'
import { createApiStore } from './apiStore'
import { apiFixture } from '../test/fixtures'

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
    expect(store.getState().data.recipesLoaded).toBe(false)
    expect(client.recipes).not.toHaveBeenCalled()
  })

  it('no carga recursos de Dashboard ni módulos operativos ajenos para cocina', async () => {
    const client = {
      me: vi.fn().mockResolvedValue({ user: { id: 'u1', role: 'cocina', name: 'Cocina' } }), loadCsrf: vi.fn(),
      settings: vi.fn().mockResolvedValue({ settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3 } }), orders: vi.fn().mockResolvedValue({ orders: [] }),
      categories: vi.fn(), products: vi.fn().mockResolvedValue({ products: [] }), inventory: vi.fn().mockResolvedValue({ items: [] }), movements: vi.fn(), recipes: vi.fn().mockResolvedValue({ recipes: [] }), users: vi.fn(), allShifts: vi.fn(), shifts: vi.fn(), replenishments: vi.fn(), kitchenQueue: vi.fn().mockResolvedValue({ queue: { active: [], pending: [], completed: [] } }),
    }
    const store = createApiStore(client)
    await store.refresh()
    expect(store.getState().status).toBe('ready')
    expect(client.inventory).toHaveBeenCalledOnce()
    expect(client.products).toHaveBeenCalledOnce()
    expect(client.categories).not.toHaveBeenCalled()
    expect(client.movements).not.toHaveBeenCalled()
    expect(client.kitchenQueue).toHaveBeenCalledOnce()
  })

  it('asigna identidad nueva a notificaciones repetidas', () => {
    const store = createApiStore({})
    store.notify('Mismo mensaje')
    const first = store.getState().toast.id
    store.notify('Mismo mensaje')
    expect(store.getState().toast.id).not.toBe(first)
  })

  it('expone la descarga administrativa sin refrescar ni mutar los datos', async () => {
    const result = { blob: new Blob(['pdf']), filename: 'reporte.pdf' }
    const client = { downloadDatabaseReport: vi.fn().mockResolvedValue(result) }
    const store = createApiStore(client)
    await expect(store.exportDatabaseReport()).resolves.toEqual(result)
    expect(client.downloadDatabaseReport).toHaveBeenCalledOnce()
  })

  it('conserva metadatos de unidades y presentaciones al normalizar inventario', async () => {
    const client = apiFixture({ data: { items: [{ id: 'i1', name: 'Queso', type: 'Ingrediente', baseUnit: 'pza', measurementFamily: 'unidades', countLabelSingular: 'rebanada', countLabelPlural: 'rebanadas', currentStock: 20, minimumStock: 5, purchasePresentation: { name: 'Paquete', quantity: 20 } }] } })
    const store = createApiStore(client)
    await store.refresh()
    expect(store.getState().data.ingredients[0]).toMatchObject({ unit: 'pza', stock: 20, minStock: 5, measurementFamily: 'unidades', countLabelPlural: 'rebanadas', purchasePresentation: { name: 'Paquete', quantity: 20 } })
  })

  it('expone acciones de creación y edición de artículos', async () => {
    const client = apiFixture()
    const store = createApiStore(client)
    await store.createInventoryItem({ name: 'Harina', type: 'Ingrediente', measurementFamily: 'peso' })
    await store.updateInventoryItem('item-1', { name: 'Harina fina', type: 'Ingrediente', measurementFamily: 'peso' })
    expect(client.createInventoryItem).toHaveBeenCalledWith({ name: 'Harina', type: 'Ingrediente', measurementFamily: 'peso' })
    expect(client.updateInventoryItem).toHaveBeenCalledWith('item-1', { name: 'Harina fina', type: 'Ingrediente', measurementFamily: 'peso' })
  })
})
