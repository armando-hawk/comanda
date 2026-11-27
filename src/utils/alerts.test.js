import { describe, expect, it } from 'vitest'
import { getOperationalAlerts, validateRecipeLines } from './alerts'

describe('validación de recetas', () => {
  it('acepta una unidad compatible y rechaza fracciones de conteo', () => {
    const ingredients = [{ id: 'flour', unit: 'g' }, { id: 'slice', unit: 'pza' }]
    expect(validateRecipeLines([{ itemId: 'flour', quantity: 1, unit: 'kg' }], ingredients)).toEqual([])
    expect(validateRecipeLines([{ itemId: 'slice', quantity: 1.5, unit: 'pza' }], ingredients)).toEqual([expect.objectContaining({ field: 'quantity' })])
  })

  it('no interpreta la ausencia autorizada de recetas del cajero como recetas faltantes', () => {
    const data = { products: [{ id: 'p1', name: 'Hamburguesa', archived: false }], recipes: null, recipesLoaded: false, ingredients: [], movements: [], orders: [] }
    expect(getOperationalAlerts(data, 'cajero')).not.toEqual(expect.arrayContaining([expect.objectContaining({ type: 'receta' })]))
  })

  it('muestra alertas administrativas de expiración por artículo, fecha y cantidad restante', () => {
    const data = { products: [], recipes: {}, recipesLoaded: true, ingredients: [{ id: 'i1', name: 'Queso amarillo', unit: 'pza', countLabelPlural: 'rebanadas', lots: [{ id: 'lot-1', expirationDate: '2026-11-30', remainingQuantity: 15 }] }], movements: [], orders: [] }
    const alerts = getOperationalAlerts(data, 'administrador', '2026-11-27')
    expect(alerts).toEqual(expect.arrayContaining([expect.objectContaining({ type: 'vencimiento', destination: '/inventario', message: expect.stringContaining('Queso amarillo') })]))
    expect(alerts.find((alert) => alert.type === 'vencimiento').message).toContain('30/11/2026')
    expect(alerts.find((alert) => alert.type === 'vencimiento').message).toContain('15 rebanadas')
  })

  it('omite alertas de expiración y receta faltante para cajero aunque el administrador sí las reciba', () => {
    const data = { products: [{ id: 'p1', name: 'Sopa', hasCompleteRecipe: false }], recipes: {}, recipesLoaded: true, ingredients: [{ id: 'i1', name: 'Desinfectante', unit: 'ml', lots: [{ id: 'lot-2', expirationDate: '2026-11-29', remainingQuantity: 5 }] }], movements: [], orders: [] }
    const adminTypes = getOperationalAlerts(data, 'administrador', '2026-11-27').map((alert) => alert.type)
    const cashierTypes = getOperationalAlerts(data, 'cajero', '2026-11-27').map((alert) => alert.type)
    expect(adminTypes).toEqual(expect.arrayContaining(['vencimiento', 'receta']))
    expect(cashierTypes).not.toEqual(expect.arrayContaining(['vencimiento', 'receta']))
  })

  it('no alerta recetas válidas ni productos archivados', () => {
    const data = { products: [{ id: 'valid', name: 'Agua', hasCompleteRecipe: true }, { id: 'old', name: 'Producto archivado', archived: true, hasCompleteRecipe: false }], recipes: { valid: [{ itemId: 'i1' }] }, recipesLoaded: true, ingredients: [], movements: [], orders: [] }
    expect(getOperationalAlerts(data, 'administrador')).not.toEqual(expect.arrayContaining([expect.objectContaining({ type: 'receta' })]))
  })
})
