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

  it('permite al administrador crear un artículo con familia y presentación de compra', async () => {
    const apiClient = apiFixture({ data: { items: [] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><InventoryPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Nuevo artículo' })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo artículo' }))
    fireEvent.change(screen.getByLabelText('Nombre del artículo'), { target: { value: 'Queso rebanado' } })
    fireEvent.change(screen.getByLabelText('Familia de medición'), { target: { value: 'unidades' } })
    fireEvent.click(screen.getByLabelText('Configurar presentación de compra'))
    fireEvent.change(screen.getByLabelText('Nombre de presentación'), { target: { value: 'Paquete' } })
    fireEvent.change(screen.getByLabelText('Equivalencia de compra'), { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear artículo' }))
    await waitFor(() => expect(apiClient.createInventoryItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Queso rebanado', measurementFamily: 'unidades', purchasePresentation: { name: 'Paquete', quantity: 20, unit: 'pza' } })))
  })

  it('oculta la creación y edición de artículos para el cajero', async () => {
    const apiClient = apiFixture({ user: { id: 'cashier', name: 'Cajero', role: 'cajero' }, data: { items: [{ id: 'i1', name: 'Pan', type: 'Ingrediente', baseUnit: 'pza', currentStock: 2, minimumStock: 8, quantityPrecision: 0 }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><InventoryPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Pan')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Nuevo artículo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar Pan' })).not.toBeInTheDocument()
  })

  it('mantiene fuera del flujo activo los controles de caducidad', async () => {
    const apiClient = apiFixture({ data: { items: [{ id: 'i1', name: 'Harina', type: 'Ingrediente', baseUnit: 'g', currentStock: 2, minimumStock: 0, quantityPrecision: 2, expirationTracking: true }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><InventoryPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Harina')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo artículo' }))
    expect(screen.queryByText('Controlar caducidad')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Entrada' }))
    expect(screen.queryByLabelText('Fecha de caducidad')).not.toBeInTheDocument()
  })

  it('habilita la caducidad del stock inicial sólo con una cantidad positiva', async () => {
    const apiClient = apiFixture({ data: { items: [] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><InventoryPage /></AppProvider></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo artículo' }))
    const initialStock = screen.getByLabelText('Stock inicial')
    const expiration = screen.getByLabelText('Caducidad del stock inicial')
    expect(initialStock.value).toBe('')
    expect(initialStock).toHaveAttribute('placeholder', '0')
    expect(expiration).toBeDisabled()
    fireEvent.change(initialStock, { target: { value: '2' } })
    expect(expiration).toBeEnabled()
    fireEvent.change(expiration, { target: { value: '2026-12-31' } })
    fireEvent.change(initialStock, { target: { value: '' } })
    expect(expiration).toBeDisabled()
    expect(expiration).toHaveValue('')
  })

  it('inicia el stock mínimo nuevo vacío con un placeholder claro', async () => {
    const apiClient = apiFixture({ data: { items: [] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><InventoryPage /></AppProvider></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo artículo' }))

    expect(screen.getByLabelText('Stock mínimo')).toHaveValue(null)
    expect(screen.getByLabelText('Stock mínimo')).toHaveAttribute('placeholder', '0')
  })
})
