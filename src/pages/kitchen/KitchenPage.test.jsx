import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import { apiFixture } from '../../test/fixtures'
import KitchenPage from './KitchenPage'

describe('cocina React', () => {
  it('muestra la cola del servidor y ejecuta transiciones autorizadas', async () => {
    const apiClient = apiFixture({ user: { id: 'kitchen', name: 'Cocina', role: 'cocina' }, data: { settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 2, banner: 'turno' }, queue: { active: [{ id: 'a1', number: '1001', status: 'en_preparacion', createdAt: '2026-11-20T10:00:00.000Z', items: [{ name: 'Sopa', quantity: 1 }] }], pending: [{ id: 'p1', number: '1002', status: 'pendiente', consumptionApplied: true, createdAt: '2026-11-20T10:01:00.000Z', items: [{ name: 'Agua', quantity: 1 }] }], completed: [] } } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><KitchenPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Orden #1001')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como listo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tomar de la cola' }))
    await waitFor(() => expect(apiClient.kitchenStatus).toHaveBeenCalledWith('a1', 'listo'))
    expect(apiClient.kitchenStart).toHaveBeenCalledWith('p1')
  })

  it('permanece visible con órdenes recién creadas y campos opcionales nulos', async () => {
    const apiClient = apiFixture({ user: { id: 'kitchen', name: 'Cocina', role: 'cocina' }, data: { queue: { active: [{ id: 'new-order', number: '1003', status: 'en_preparacion', created_at: '2026-11-22T10:00:00.000Z', consumption_applied: 1, notes: null, items: null }], pending: [], completed: [] } } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><KitchenPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Orden #1003')).toBeInTheDocument())
    expect(screen.getByText('Pantalla de cocina')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Marcar como listo' })).toBeInTheDocument()
  })

  it('renderiza varias órdenes pendientes sin recetas ni notas', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { queue: { active: [], pending: [{ id: 'pending-1', number: '1004', status: 'pendiente', consumptionApplied: 1, createdAt: '2026-11-22T10:01:00.000Z', notes: null, items: [] }, { id: 'pending-2', number: '1005', status: 'pendiente', consumptionApplied: 1, createdAt: '2026-11-22T10:02:00.000Z', items: [{ name: 'Agua', quantity: 1 }] }], completed: [] } } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><KitchenPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Orden #1004')).toBeInTheDocument())
    expect(screen.getByText('Orden #1005')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Tomar de la cola' })).toHaveLength(2)
  })
})
