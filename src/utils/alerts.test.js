import { describe, expect, it } from 'vitest'
import { validateRecipeLines } from './alerts'

describe('validación de recetas', () => {
  it('acepta una unidad compatible y rechaza fracciones de conteo', () => {
    const ingredients = [{ id: 'flour', unit: 'g' }, { id: 'slice', unit: 'pza' }]
    expect(validateRecipeLines([{ itemId: 'flour', quantity: 1, unit: 'kg' }], ingredients)).toEqual([])
    expect(validateRecipeLines([{ itemId: 'slice', quantity: 1.5, unit: 'pza' }], ingredients)).toEqual([expect.objectContaining({ field: 'quantity' })])
  })
})
