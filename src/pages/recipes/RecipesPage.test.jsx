import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import { apiFixture } from '../../test/fixtures'
import RecipesPage from './RecipesPage'

describe('recetas React', () => {
  it('mantiene el editor en solo lectura para cocina', async () => {
    const apiClient = apiFixture({ user: { id: 'kitchen', name: 'Cocina', role: 'cocina' }, data: { products: [{ id: 'p1', name: 'Hamburguesa', priceMinor: 14900 }], items: [{ id: 'i1', name: 'Carne', type: 'Ingrediente', baseUnit: 'g', unit: 'g', currentStock: 1000, minimumStock: 100 }], recipes: [{ productId: 'p1', itemId: 'i1', quantity: 180, unit: 'g' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><RecipesPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('option', { name: 'Hamburguesa' })).toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Guardar receta' })).toBeDisabled()
    expect(apiClient.saveRecipe).not.toHaveBeenCalled()
  })

  it('permite al administrador crear una receta válida', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { products: [{ id: 'p1', name: 'Hamburguesa', priceMinor: 14900 }], items: [{ id: 'i1', name: 'Carne', type: 'Ingrediente', baseUnit: 'g', unit: 'g', currentStock: 1000, minimumStock: 100 }], recipes: [{ productId: 'p1', itemId: 'i1', quantity: 100, unit: 'g' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><RecipesPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('option', { name: 'Hamburguesa' })).toBeInTheDocument())
    await waitFor(() => expect(screen.getByLabelText('Cantidad 1')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('Cantidad 1'), { target: { value: '180' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar receta' }))
    await waitFor(() => expect(apiClient.saveRecipe).toHaveBeenCalledWith({ productId: 'p1', lines: [{ itemId: 'i1', quantity: 180, unit: 'g' }] }))
  })

  it('muestra y conserva una unidad compatible distinta de la unidad base', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { products: [{ id: 'p1', name: 'Sopa', priceMinor: 10000 }], items: [{ id: 'i1', name: 'Harina', type: 'Ingrediente', baseUnit: 'g', unit: 'g', currentStock: 1000, minimumStock: 100 }], recipes: [{ productId: 'p1', itemId: 'i1', quantity: 1, unit: 'kg' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><RecipesPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('option', { name: 'Sopa' })).toBeInTheDocument())
    await waitFor(() => expect(screen.getByLabelText('Cantidad 1')).toBeInTheDocument())
    expect(screen.getByRole('option', { name: 'kg' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar receta' }))
    await waitFor(() => expect(apiClient.saveRecipe).toHaveBeenCalledWith({ productId: 'p1', lines: [{ itemId: 'i1', quantity: 1, unit: 'kg' }] }))
  })

  it('muestra etiquetas de conteo estáticas y elimina el panel duplicado de consumo', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { products: [{ id: 'p1', name: 'Pan', priceMinor: 1000 }], items: [{ id: 'i1', name: 'Pan', type: 'Suministro', baseUnit: 'pza', unit: 'pza', measurementFamily: 'unidades', countLabelPlural: 'piezas', currentStock: 10, minimumStock: 1 }], recipes: [{ productId: 'p1', itemId: 'i1', quantity: 1, unit: 'pza' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><RecipesPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByLabelText('Cantidad 1')).toBeInTheDocument())
    expect(screen.getByText('piezas')).toBeInTheDocument()
    expect(screen.queryByText('Consumo de una orden')).not.toBeInTheDocument()
  })

  it('mantiene vacío el campo de cantidad mientras se edita y valida al guardar', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { products: [{ id: 'p1', name: 'Hamburguesa', priceMinor: 14900 }], items: [{ id: 'i1', name: 'Carne', type: 'Ingrediente', baseUnit: 'g', unit: 'g', currentStock: 1000, minimumStock: 100 }], recipes: [{ productId: 'p1', itemId: 'i1', quantity: 100, unit: 'g' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><RecipesPage /></AppProvider></MemoryRouter>)
    const quantity = await screen.findByLabelText('Cantidad 1')
    fireEvent.change(quantity, { target: { value: '' } })

    expect(quantity).toHaveValue(null)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar receta' }))
    expect(apiClient.saveRecipe).not.toHaveBeenCalled()
    expect(screen.getByText('La cantidad debe ser mayor que cero.')).toBeInTheDocument()
  })
})
