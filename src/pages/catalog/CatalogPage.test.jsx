import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import { apiFixture } from '../../test/fixtures'
import CatalogPage from './CatalogPage'

describe('catálogo React', () => {
  it('renderiza productos y crea un producto desde el formulario', async () => {
    const apiClient = apiFixture({ data: { categories: [{ id: 'cat-1', name: 'Bebidas' }], products: [{ id: 'p1', name: 'Agua', category: 'Bebidas', categoryId: 'cat-1', priceMinor: 2850, available: true, description: 'Natural' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><CatalogPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Agua')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo producto' }))
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Limonada' } })
    fireEvent.change(screen.getByLabelText('Precio'), { target: { value: '45' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }))
    await waitFor(() => expect(apiClient.createProduct).toHaveBeenCalledWith(expect.objectContaining({ name: 'Limonada', priceMinor: 4500, categoryId: 'cat-1' })))
  })
})
