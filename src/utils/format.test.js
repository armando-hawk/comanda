import { describe, expect, it } from 'vitest'
import { formatInventoryQuantity } from './format'

describe('formato de inventario', () => {
  it('usa etiquetas personalizadas para unidades de conteo', () => {
    const item = { unit: 'pza', countLabelSingular: 'rebanada', countLabelPlural: 'rebanadas' }
    expect(formatInventoryQuantity(item, 1)).toContain('rebanada')
    expect(formatInventoryQuantity(item, 2)).toContain('rebanadas')
  })
})
