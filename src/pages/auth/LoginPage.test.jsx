import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import LoginPage from './LoginPage'

function client() {
  const user = { id: 'u1', name: 'Ana', role: 'cajero' }
  return {
    me: vi.fn().mockResolvedValueOnce({ user: null }).mockResolvedValue({ user }), login: vi.fn().mockResolvedValue({ user }), loadCsrf: vi.fn(),
    categories: vi.fn().mockResolvedValue({ categories: [] }), products: vi.fn().mockResolvedValue({ products: [] }), inventory: vi.fn().mockResolvedValue({ items: [] }), movements: vi.fn().mockResolvedValue({ movements: [] }), recipes: vi.fn().mockResolvedValue({ recipes: [] }), settings: vi.fn().mockResolvedValue({ settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3, banner: 'turno' } }), orders: vi.fn().mockResolvedValue({ orders: [] }), shifts: vi.fn().mockResolvedValue({ shift: null }), replenishments: vi.fn().mockResolvedValue({ requests: [] }),
  }
}

describe('acceso React', () => {
  it('envía credenciales y conserva el soporte de contraseña', async () => {
    const apiClient = client()
    render(<AppProvider apiClient={apiClient}><MemoryRouter><LoginPage /></MemoryRouter></AppProvider>)
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'ana@comanda.local' } })
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'una-clave-segura-123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    await waitFor(() => expect(apiClient.login).toHaveBeenCalledWith({ email: 'ana@comanda.local', password: 'una-clave-segura-123' }))
  })
})
