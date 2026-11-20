import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import { apiFixture } from '../../test/fixtures'
import AdministrationPage from './AdministrationPage'

describe('administración React', () => {
  it('guarda política de pago y capacidad de cocina', async () => {
    const apiClient = apiFixture({ data: { users: [{ id: 'c1', name: 'Cajero', role: 'cajero', active: true }], settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3, banner: 'turno' } } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><AdministrationPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Políticas del restaurante')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('Capacidad simultánea de cocina'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar configuración' }))
    await waitFor(() => expect(apiClient.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ kitchenCapacity: 5 })))
  })
})
