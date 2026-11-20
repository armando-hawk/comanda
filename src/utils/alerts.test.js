import { describe, expect, it } from 'vitest'
import { getOperationalAlerts } from './alerts'

describe('alertas operativas', () => {
  it('prioriza y deduplica pedidos, stock y recetas incompletas', () => {
    const alerts = getOperationalAlerts({
      products: [{ id: 'p1', name: 'Producto sin receta' }],
      ingredients: [{ id: 'i1', name: 'Harina', minStock: 5, stock: 0, type: 'Ingrediente', unit: 'g' }],
      recipes: {},
      orders: [{ id: 'o1', number: '1', status: 'pendiente' }, { id: 'o2', number: '2', status: 'pendiente' }],
      movements: [],
    })
    expect(alerts.map((alert) => alert.type)).toEqual(['pedido', 'stock', 'receta'])
    expect(alerts[0].count).toBe(2)
  })
})
