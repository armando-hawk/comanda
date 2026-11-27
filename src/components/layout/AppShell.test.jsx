import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import AppShell from './AppShell'

function client(role) {
  return {
    me: vi.fn().mockResolvedValue({ user: { id: 'u1', name: 'Ana', role } }), loadCsrf: vi.fn(),
    categories: vi.fn().mockResolvedValue({ categories: [] }), products: vi.fn().mockResolvedValue({ products: [] }), inventory: vi.fn().mockResolvedValue({ items: [] }), movements: vi.fn().mockResolvedValue({ movements: [] }), recipes: vi.fn().mockResolvedValue({ recipes: [] }), settings: vi.fn().mockResolvedValue({ settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3, banner: 'turno' } }), orders: vi.fn().mockResolvedValue({ orders: [] }), users: vi.fn().mockResolvedValue({ users: [] }), allShifts: vi.fn().mockResolvedValue({ shifts: [] }), replenishments: vi.fn().mockResolvedValue({ requests: [] }), kitchenQueue: vi.fn().mockResolvedValue({ queue: { active: [], pending: [], completed: [] } }),
  }
}

describe('shell React y navegación por rol', () => {
  it('muestra los módulos permitidos al administrador', async () => {
    render(<AppProvider apiClient={client('administrador')}><MemoryRouter><AppShell route="/dashboard"><div>Contenido</div></AppShell></MemoryRouter></AppProvider>)
    await waitFor(() => expect(screen.getByRole('link', { name: /Catálogo/ })).toBeInTheDocument())
    expect(screen.getByRole('link', { name: /Administración/ })).toBeInTheDocument()
  })

  it('oculta módulos administrativos al cajero', async () => {
    render(<AppProvider apiClient={client('cajero')}><MemoryRouter><AppShell route="/caja"><div>Contenido</div></AppShell></MemoryRouter></AppProvider>)
    await waitFor(() => expect(screen.getByRole('link', { name: /Caja y pedidos/ })).toBeInTheDocument())
    expect(screen.queryByRole('link', { name: /Catálogo/ })).not.toBeInTheDocument()
  })

  it('oculta Resumen a cocina', async () => {
    render(<AppProvider apiClient={client('cocina')}><MemoryRouter><AppShell><div>Contenido</div></AppShell></MemoryRouter></AppProvider>)
    await waitFor(() => expect(screen.getByRole('link', { name: /Cocina/ })).toBeInTheDocument())
    expect(screen.queryByRole('link', { name: /Resumen/ })).not.toBeInTheDocument()
  })
})
