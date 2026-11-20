import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { AppProvider, useAppContext } from './AppContext'

function Probe() {
  const { status, data } = useAppContext()
  return <output>{status}:{data.products[0]?.price ?? 'sin-productos'}</output>
}

function clientFixture(overrides = {}) {
  return {
    me: vi.fn().mockResolvedValue({ user: { id: 'admin-1', role: 'administrador', name: 'Admin' } }),
    loadCsrf: vi.fn().mockResolvedValue('csrf'),
    categories: vi.fn().mockResolvedValue({ categories: [] }),
    products: vi.fn().mockResolvedValue({ products: [{ id: 'p1', name: 'Agua', priceMinor: 2850 }] }),
    inventory: vi.fn().mockResolvedValue({ items: [] }),
    movements: vi.fn().mockResolvedValue({ movements: [] }),
    recipes: vi.fn().mockResolvedValue({ recipes: [] }),
    settings: vi.fn().mockResolvedValue({ settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3 } }),
    orders: vi.fn().mockResolvedValue({ orders: [] }),
    users: vi.fn().mockResolvedValue({ users: [] }),
    allShifts: vi.fn().mockResolvedValue({ shifts: [] }),
    replenishments: vi.fn().mockResolvedValue({ requests: [] }),
    kitchenQueue: vi.fn().mockResolvedValue({ queue: { active: [], pending: [], completed: [] } }),
    ...overrides,
  }
}

describe('estado React de Comanda', () => {
  it('restaura sesión y expone datos normalizados', async () => {
    render(<AppProvider apiClient={clientFixture()}><Probe /></AppProvider>)
    await waitFor(() => expect(screen.getByText('ready:28.5')).toBeInTheDocument())
  })

  it('limpia el usuario cuando la sesión expira', async () => {
    render(<AppProvider apiClient={clientFixture({ me: vi.fn().mockResolvedValue({ user: null }) })}><Probe /></AppProvider>)
    await waitFor(() => expect(screen.getByText('unauthenticated:sin-productos')).toBeInTheDocument())
  })
})
