import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import QuantityInput from './QuantityInput'

describe('QuantityInput', () => {
  it('incrementa y decrementa de uno en uno sin bloquear decimales manuales', () => {
    const onChange = vi.fn()
    render(<QuantityInput value="1.5" onChange={onChange} ariaLabel="Cantidad" />)

    fireEvent.click(screen.getByRole('button', { name: 'Aumentar Cantidad' }))
    fireEvent.click(screen.getByRole('button', { name: 'Disminuir Cantidad' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Cantidad' }), { target: { value: '2.75' } })

    expect(onChange).toHaveBeenNthCalledWith(1, 2.5)
    expect(onChange).toHaveBeenNthCalledWith(2, 0.5)
    expect(onChange).toHaveBeenNthCalledWith(3, '2.75')
  })

  it('no decrementa debajo del mínimo y anuncia la unidad', () => {
    const onChange = vi.fn()
    render(<QuantityInput value={0} min={0} onChange={onChange} ariaLabel="Stock inicial" unit="piezas" />)

    fireEvent.click(screen.getByRole('button', { name: 'Disminuir Stock inicial' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText('piezas')).toBeInTheDocument()
  })
})
