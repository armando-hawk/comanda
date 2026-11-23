import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import { apiFixture } from '../../test/fixtures'
import InventoryPage from './InventoryPage'

describe('inventario React', () => {
  it('permite al cajero solicitar reposición sin registrar movimientos', async () => {
    const apiClient = apiFixture({ user: { id: 'cashier', name: 'Cajero', role: 'cajero' }, data: { items: [{ id: 'i1', name: 'Pan', type: 'Ingrediente', baseUnit: 'pza', currentStock: 2, minimumStock: 8, quantityPrecision: 0 }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><InventoryPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Pan')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar reposición' }))
    fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    await waitFor(() => expect(apiClient.createReplenishment).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'i1', quantity: 10 })))
    expect(apiClient.addMovement).not.toHaveBeenCalled()
  })

  it('deja la entrada en cada fila y elimina la acción duplicada del encabezado', async () => {
    const apiClient = apiFixture({ data: { items: [{ id: 'i1', name: 'Pan', type: 'Ingrediente', baseUnit: 'pza', currentStock: 2, minimumStock: 8, quantityPrecision: 0 }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><InventoryPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Pan')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Registrar movimiento' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Entrada' })).toHaveClass('button-primary')
  })
})
