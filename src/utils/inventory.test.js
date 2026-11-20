import { describe, expect, it } from 'vitest'
import { getInventoryStatus, getStockStatus } from './inventory'

describe('estados de inventario', () => {
  it('distingue stock normal, por reponer, agotado y negativo', () => {
    expect(getStockStatus(11, 10)).toBe('normal')
    expect(getStockStatus(10, 10)).toBe('reponer')
    expect(getStockStatus(1, 10)).toBe('reponer')
    expect(getStockStatus(0, 10)).toBe('agotado')
    expect(getStockStatus(-2, 10)).toBe('inconsistente')
  })

  it('devuelve el artículo con su stock calculado', () => {
    expect(getInventoryStatus({ id: 'item', minStock: 4 }, -1)).toMatchObject({ id: 'item', currentStock: -1, status: 'inconsistente' })
  })
})
