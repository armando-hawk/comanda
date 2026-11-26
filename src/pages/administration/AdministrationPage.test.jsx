import { describe, expect, it, vi } from 'vitest'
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
    expect(screen.getByText('cocina@test.local')).toBeInTheDocument()
    expect(screen.getByText('Cocina', { selector: 'small' })).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Desactivar' })[0])
    expect(screen.getByRole('dialog')).toHaveTextContent('sin borrar su historial')
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar cuenta' }))
    await waitFor(() => expect(apiClient.deactivateUser).toHaveBeenCalledWith('kitchen'))
  })

  it('no muestra acción de desactivación para la propia cuenta', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { users: [{ id: 'admin', name: 'Admin', email: 'admin@test.local', role: 'administrador', active: 1 }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><AdministrationPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('admin@test.local')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Desactivar' })).not.toBeInTheDocument()
  })

  it('descarga el reporte PDF y evita un segundo clic mientras genera', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' } })
    let resolveDownload
    apiClient.downloadDatabaseReport.mockReturnValue(new Promise((resolve) => { resolveDownload = resolve }))
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:reporte')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    render(<MemoryRouter><AppProvider apiClient={apiClient}><AdministrationPage /></AppProvider></MemoryRouter>)
    const button = await screen.findByRole('button', { name: 'Exportar datos a PDF' })
    fireEvent.click(button); fireEvent.click(button)
    expect(apiClient.downloadDatabaseReport).toHaveBeenCalledOnce()
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    resolveDownload({ blob: new Blob(['pdf']), filename: 'reporte.pdf' })
    await waitFor(() => expect(button).not.toBeDisabled())
    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:reporte')
    createObjectURL.mockRestore(); revokeObjectURL.mockRestore()
  })

  it('muestra un error en español si falla la descarga', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' } })
    apiClient.downloadDatabaseReport.mockRejectedValue(new Error('No se pudo descargar el reporte.'))
    render(<MemoryRouter><AppProvider apiClient={apiClient}><AdministrationPage /></AppProvider></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: 'Exportar datos a PDF' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo descargar el reporte.')
  })
})
