import { describe, expect, it, vi } from 'vitest'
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

  it('separa la disponibilidad efectiva del control manual y permite archivado administrativo', async () => {
    const apiClient = apiFixture({ data: { categories: [{ id: 'cat-1', name: 'Bebidas' }], products: [{ id: 'p1', name: 'Agua', category: 'Bebidas', categoryId: 'cat-1', priceMinor: 2850, price: 28.5, available: false, manualAvailable: true, availabilityStatus: 'sin_stock', hasCompleteRecipe: true, description: 'Natural' }] } })
    apiClient.updateProduct.mockResolvedValue({})
    apiClient.archiveProduct.mockResolvedValue({})
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<MemoryRouter><AppProvider apiClient={apiClient}><CatalogPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Agua')).toBeInTheDocument())
    expect(screen.getByText('No disponible')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('switch', { name: 'Deshabilitar Agua' }))
    await waitFor(() => expect(apiClient.updateProduct).toHaveBeenCalledWith('p1', expect.objectContaining({ available: false })))
    fireEvent.click(screen.getByRole('button', { name: 'Archivar Agua' }))
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Agua'))
    await waitFor(() => expect(apiClient.archiveProduct).toHaveBeenCalledWith('p1'))
    confirm.mockRestore()
  })

  it('muestra la receta real de un producto deshabilitado y usa un control manual compacto', async () => {
    const apiClient = apiFixture({ data: { categories: [{ id: 'cat-1', name: 'Carnes' }], products: [{ id: 'p1', name: 'Chuletas', category: 'Carnes', categoryId: 'cat-1', priceMinor: 18000, price: 180, available: false, manualAvailable: false, availabilityStatus: 'deshabilitado', hasCompleteRecipe: true, description: '' }], recipes: [{ productId: 'p1', itemId: 'i1', quantity: 1, unit: 'pza' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><CatalogPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Chuletas')).toBeInTheDocument())

    expect(screen.getByText('1 ingrediente')).toBeInTheDocument()
    expect(screen.queryByText('Sin receta completa')).not.toBeInTheDocument()
    expect(screen.getByText('Deshabilitado')).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Habilitar Chuletas' })).toHaveAttribute('aria-checked', 'false')
  })

  it('muestra un placeholder monetario al crear un producto', async () => {
    const apiClient = apiFixture({ data: { categories: [{ id: 'cat-1', name: 'Bebidas' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><CatalogPage /></AppProvider></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo producto' }))

    expect(screen.getByLabelText('Precio')).toHaveAttribute('placeholder', '0.00')
    expect(screen.getByLabelText('Precio')).toHaveValue(null)
  })
})
