import { describe, expect, it } from 'vitest'
import { AppError } from '../errors.js'
import { baseUnitForMeasurementFamily, measurementFamilyForBaseUnit, normalizeInventoryItemInput, normalizeMovementInput, unitOptionsForItem } from './inventoryItems.js'

describe('modelo de artículos de inventario', () => {
  it.each([
    ['peso', 'g'],
    ['volumen', 'ml'],
    ['unidades', 'pza'],
  ])('resuelve la unidad base de la familia %s', (family, baseUnit) => {
    expect(baseUnitForMeasurementFamily(family)).toBe(baseUnit)
    expect(measurementFamilyForBaseUnit(baseUnit)).toBe(family)
  })

  it('mantiene pieza como alias histórico de la familia de conteo', () => {
    expect(measurementFamilyForBaseUnit('pieza')).toBe('unidades')
  })

  it('normaliza un artículo de suministro por peso y su presentación', () => {
    const item = normalizeInventoryItemInput({ name: 'Harina', type: 'Suministro', measurementFamily: 'peso', minimumStock: 1000, initialStock: 0, purchasePresentation: { name: 'Saco', quantity: 25, unit: 'kg' } })
    expect(item).toMatchObject({ name: 'Harina', type: 'Suministro', baseUnit: 'g', quantityPrecision: 2, minimumStock: 1000, initialStock: 0 })
    expect(item.purchasePresentation).toEqual({ name: 'Saco', quantity: 25000 })
  })

  it('normaliza una presentación de botella a mililitros', () => {
    const item = normalizeInventoryItemInput({ name: 'Aceite', type: 'Ingrediente', measurementFamily: 'volumen', purchasePresentation: { name: 'Botella', quantity: 900, unit: 'ml' } })
    expect(item.baseUnit).toBe('ml')
    expect(item.purchasePresentation).toEqual({ name: 'Botella', quantity: 900 })
  })

  it('normaliza etiquetas y presentación de conteo sin convertir entre artículos', () => {
    const item = normalizeInventoryItemInput({ name: 'Queso rebanado', type: 'Ingrediente', measurementFamily: 'unidades', countLabelSingular: 'rebanada', countLabelPlural: 'rebanadas', purchasePresentation: { name: 'Paquete', quantity: 20, unit: 'pza' } })
    expect(item).toMatchObject({ baseUnit: 'pza', countLabelSingular: 'rebanada', countLabelPlural: 'rebanadas', quantityPrecision: 0 })
    expect(item.purchasePresentation).toEqual({ name: 'Paquete', quantity: 20 })
    expect(unitOptionsForItem(item)).toEqual([{ value: 'pza', label: 'rebanadas' }])
  })

  it('rechaza datos inválidos y presentaciones incompatibles', () => {
    expect(() => normalizeInventoryItemInput({ name: '', type: 'Ingrediente', measurementFamily: 'peso' })).toThrow(AppError)
    expect(() => normalizeInventoryItemInput({ name: 'Queso', type: 'Ingrediente', measurementFamily: 'unidades', purchasePresentation: { name: 'Paquete', quantity: 1.5, unit: 'pza' } })).toThrow('entero')
    expect(() => normalizeInventoryItemInput({ name: 'Aceite', type: 'Ingrediente', measurementFamily: 'volumen', purchasePresentation: { name: 'Saco', quantity: 2, unit: 'kg' } })).toThrow('compatible')
  })

  it('convierte una entrada por presentación a unidades base y conserva sus metadatos', () => {
    const item = normalizeInventoryItemInput({ name: 'Queso', type: 'Ingrediente', measurementFamily: 'unidades', countLabelSingular: 'rebanada', countLabelPlural: 'rebanadas', purchasePresentation: { name: 'Paquete', quantity: 20, unit: 'pza' } })
    expect(normalizeMovementInput(item, { type: 'entrada', quantity: 3, purchasePresentation: true })).toEqual({ quantity: 60, unit: 'pza', purchasePresentationName: 'Paquete', purchasePresentationQuantity: 20, purchasePresentationUnits: 3 })
  })

  it('mantiene decimales manuales de peso y volumen y rechaza fracciones de conteo', () => {
    const flour = normalizeInventoryItemInput({ name: 'Harina', type: 'Ingrediente', measurementFamily: 'peso' })
    expect(normalizeMovementInput(flour, { type: 'entrada', quantity: 1.5, unit: 'kg' })).toMatchObject({ quantity: 1500, unit: 'g' })
    const cheese = normalizeInventoryItemInput({ name: 'Queso', type: 'Ingrediente', measurementFamily: 'unidades' })
    expect(() => normalizeMovementInput(cheese, { type: 'entrada', quantity: 1.5, unit: 'pza' })).toThrow('entero')
  })
})
