import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import { apiFixture } from '../../test/fixtures'
import { formatCurrency } from '../../utils/format'
import CashierPage from './CashierPage'

describe('caja React', () => {
  it('crea una orden con descuento porcentual', async () => {
    const apiClient = apiFixture({ user: { id: 'cashier', name: 'Cajero', role: 'cajero' }, data: { products: [{ id: 'p1', name: 'Agua', category: 'Bebidas', priceMinor: 2850, available: true, description: '' }], categories: [{ id: 'cat', name: 'Bebidas' }], settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3, banner: 'turno' }, shift: { id: 'shift', status: 'activo', startsAt: '2026-11-20T10:00:00.000Z' } } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><CashierPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('button', { name: /Agua/ })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Agua/ }))
    fireEvent.change(screen.getByLabelText('Descuento manual'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear pedido' }))
    await waitFor(() => expect(apiClient.createOrder).toHaveBeenCalledWith(expect.objectContaining({ discountPercent: 5, items: [{ productId: 'p1', quantity: 1 }] })))
  })

  it('mantiene visibles los productos no disponibles y bloquea agregarlos', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { products: [{ id: 'p1', name: 'Agua', category: 'Bebidas', priceMinor: 2850, available: false, availabilityStatus: 'sin_stock', description: '' }], categories: [{ id: 'cat', name: 'Bebidas' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><CashierPage /></AppProvider></MemoryRouter>)
    const product = await screen.findByRole('button', { name: /Agua/ })
    expect(product).toBeDisabled()
    expect(screen.getByText('No disponible por el momento')).toBeInTheDocument()
  })

  it('permite borrar el descuento y envía el campo vacío como cero', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Admin', role: 'administrador' }, data: { products: [{ id: 'p1', name: 'Agua', category: 'Bebidas', priceMinor: 2850, available: true, description: '' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><CashierPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('button', { name: /Agua/ })).toBeInTheDocument())
    const discount = screen.getByLabelText('Descuento manual')
    expect(discount.value).toBe('')
    fireEvent.click(screen.getByRole('button', { name: /Agua/ }))
    fireEvent.change(discount, { target: { value: '10' } })
    fireEvent.change(discount, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear pedido' }))
    await waitFor(() => expect(apiClient.createOrder).toHaveBeenCalledWith(expect.objectContaining({ discountPercent: 0 })))
  })

  it('muestra el total persistido con descuento en pedidos existentes', async () => {
    const apiClient = apiFixture({ user: { id: 'cashier', name: 'Cajero', role: 'cajero' }, data: { settings: { paymentPolicy: 'after_preparation', kitchenCapacity: 3, banner: 'turno' }, shift: { id: 'shift', status: 'activo', startsAt: '2026-11-20T10:00:00.000Z' }, orders: [{ id: 'o1', number: 1, status: 'listo', paymentStatus: 'pendiente', paymentPolicy: 'after_preparation', items: [{ productId: 'p1', name: 'Agua', price: 28.5, quantity: 1 }], subtotalMinor: 2850, discountMinor: 500, totalMinor: 2350, createdAt: '2026-11-20T10:00:00.000Z' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><CashierPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText(formatCurrency(23.5))).toBeInTheDocument())
  })

  it('permite al administrador crear pedidos aunque no tenga turno', async () => {
    const apiClient = apiFixture({ user: { id: 'admin', name: 'Administrador', role: 'administrador' }, data: { products: [{ id: 'p1', name: 'Agua', category: 'Bebidas', priceMinor: 2850, available: true, description: '' }] } })
    render(<MemoryRouter><AppProvider apiClient={apiClient}><CashierPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('button', { name: /Agua/ })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Agua/ }))
    expect(screen.getByRole('button', { name: 'Crear pedido' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Crear pedido' }))
    await waitFor(() => expect(apiClient.createOrder).toHaveBeenCalledWith(expect.objectContaining({ items: [{ productId: 'p1', quantity: 1 }] })))
  })
})
