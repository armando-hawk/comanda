import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import { apiFixture } from '../../test/fixtures'
import AdministrationPage from './AdministrationPage'

describe('administración React', () => {
  it('muestra usuarios de todos los roles y permite desactivar una cuenta', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { users: [{ id: 'admin', name: 'Admin', email: 'admin@test.local', role: 'administrador', active: 1 }, { id: 'kitchen', name: 'Cocina', email: 'cocina@test.local', role: 'cocina', active: 1 }, { id: 'cashier', name: 'Cajero', email: 'cash@test.local', role: 'cajero', active: 1 }] } })
    apiClient.deactivateUser.mockResolvedValue({ user: { id: 'kitchen', active: false } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><AdministrationPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Cocina')).toBeInTheDocument())
    expect(screen.getByText('cocina@test.local · Cocina')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Desactivar' })[0])
    expect(screen.getByRole('dialog')).toHaveTextContent('sin borrar su historial')
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar cuenta' }))
    await waitFor(() => expect(apiClient.deactivateUser).toHaveBeenCalledWith('kitchen'))
  })

  it('no muestra acción de desactivación para la propia cuenta', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { users: [{ id: 'admin', name: 'Admin', email: 'admin@test.local', role: 'administrador', active: 1 }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><AdministrationPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('admin@test.local · Administrador')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Desactivar' })).not.toBeInTheDocument()
  })
})
