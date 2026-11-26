import { describe, expect, it } from 'vitest'
import { areCompatibleUnits, convertUnit, unitOptionsForItem } from './conversions'
import { calculateOrderConsumption, hasConsumptionBeenApplied } from './inventory'

describe('conversiones y consumo', () => {
  it('convierte kilogramos a gramos', () => {
    expect(convertUnit(1, 'kg', 'g')).toBe(1000)
  })

  it('convierte litros a mililitros', () => {
    expect(convertUnit(1.5, 'L', 'ml')).toBe(1500)
  })

  it('agrupa ingredientes compartidos y multiplica cantidades', () => {
    const recipes = {
      burger: [{ itemId: 'carne', quantity: 180, unit: 'g' }],
      combo: [{ itemId: 'carne', quantity: 90, unit: 'g' }],
    }
    const consumption = calculateOrderConsumption([
      { productId: 'burger', quantity: 2 },
      { productId: 'combo', quantity: 1 },
    ], recipes)
    expect(consumption).toEqual([{ itemId: 'carne', quantity: 450, unit: 'g' }])
  })

  it('rechaza conversiones incompatibles', () => {
    expect(() => convertUnit(1, 'kg', 'ml')).toThrow('No se puede convertir')
    expect(areCompatibleUnits('kg', 'g')).toBe(true)
    expect(areCompatibleUnits('kg', 'ml')).toBe(false)
  })

  it('ofrece piezas con la etiqueta personalizada del artículo', () => {
    expect(unitOptionsForItem({ unit: 'pza', countLabelPlural: 'rebanadas' })).toEqual([{ value: 'pza', label: 'rebanadas' }])
    expect(areCompatibleUnits('pza', 'pieza')).toBe(true)
  })

  it('previene descuentos duplicados para una orden confirmada', () => {
    const recipes = { burger: [{ itemId: 'carne', quantity: 180, unit: 'g' }] }
    const first = calculateOrderConsumption([{ productId: 'burger', quantity: 1 }], recipes)
    expect(first[0].quantity).toBe(180)
    expect(hasConsumptionBeenApplied({ id: 'order-1', consumptionApplied: true }, [])).toBe(true)
    expect(hasConsumptionBeenApplied({ id: 'order-1', consumptionApplied: false }, [{ orderId: 'order-1' }])).toBe(true)
    expect(hasConsumptionBeenApplied({ id: 'order-2', consumptionApplied: false }, [])).toBe(false)
  })
})
