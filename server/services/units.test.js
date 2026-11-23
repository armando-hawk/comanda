import { describe, expect, it } from 'vitest'
import { areCompatibleUnits, convertUnit, validateQuantity } from './units.js'

describe('conversiones de inventario', () => {
  it.each([
    ['kg a g', 1.5, 'kg', 'g', 1500],
    ['g a kg', 500, 'g', 'kg', 0.5],
    ['L a ml', 1.5, 'L', 'ml', 1500],
    ['ml a L', 500, 'ml', 'L', 0.5],
    ['pza a pieza', 3, 'pza', 'pieza', 3],
    ['pieza a pza', 3, 'pieza', 'pza', 3],
  ])('convierte %s', (_label, quantity, from, to, expected) => {
    expect(convertUnit(quantity, from, to)).toBe(expected)
  })

  it('rechaza conversiones incompatibles y metadatos ausentes', () => {
    expect(areCompatibleUnits('kg', 'g')).toBe(true)
    expect(areCompatibleUnits('L', 'ml')).toBe(true)
    expect(areCompatibleUnits('pza', 'pieza')).toBe(true)
    expect(areCompatibleUnits('kg', 'ml')).toBe(false)
    expect(() => convertUnit(1, 'kg', 'ml')).toThrow('No se puede convertir')
    expect(() => convertUnit(1, 'g', undefined)).toThrow('unidad destino no definida')
    expect(() => convertUnit(1, undefined, 'g')).toThrow('unidad origen no definida')
  })

  it('mantiene cantidades enteras para artículos por pieza', () => {
    expect(validateQuantity(2, 'pza', 0)).toBe(true)
    expect(validateQuantity(1.5, 'pza', 0)).toBe(false)
  })
})
