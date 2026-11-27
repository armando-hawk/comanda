import { describe, expect, it } from 'vitest'
import { calculateDiscount, getOrderTotals } from './orders'

describe('totales y descuentos de caja', () => {
  it('limita el descuento al subtotal y evita valores negativos', () => {
    expect(calculateDiscount(100, -10)).toBe(0)
    expect(calculateDiscount(100, 140)).toBe(100)
    expect(getOrderTotals([{ price: 60, quantity: 2 }], 25)).toEqual({ subtotal: 120, discount: 30, total: 90 })
  })

  it('acepta un carrito vacío sin producir totales negativos', () => {
    expect(getOrderTotals([], 10)).toEqual({ subtotal: 0, discount: 0, total: 0 })
  })
})
