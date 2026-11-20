import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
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
})
