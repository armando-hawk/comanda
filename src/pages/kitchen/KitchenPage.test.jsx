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
})
