import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'

describe('fundación React de Comanda', () => {
  it('renderiza el estado inicial de acceso en español', () => {
    render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)
    expect(screen.getByText('Acceso de personal')).toBeInTheDocument()
  })
})
