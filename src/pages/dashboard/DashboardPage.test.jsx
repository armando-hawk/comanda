import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../app/AppContext'
import { apiFixture } from '../../test/fixtures'
import DashboardPage from './DashboardPage'

describe('dashboard React', () => {
  it('muestra resumen operativo y enlaces de trabajo', async () => {
    render(<MemoryRouter><AppProvider apiClient={apiFixture()}><DashboardPage /></AppProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Vista rápida')).toBeInTheDocument())
    expect(screen.getByRole('link', { name: /Pedidos del día/ })).toHaveAttribute('href', '/caja')
    expect(screen.getByText('Actividad reciente')).toBeInTheDocument()
    expect(screen.queryByText('Ritmo del turno')).not.toBeInTheDocument()
  })
})
