import { AppError } from '../errors.js'
import { areCompatibleUnits, convertUnit, validateQuantity } from './units.js'

const FAMILY_BASE_UNITS = { peso: 'g', volumen: 'ml', unidades: 'pza' }
const DEFAULT_COUNT_LABELS = { singular: 'pieza', plural: 'piezas' }

function validationError(message) { throw new AppError(400, message, 'VALIDATION_ERROR') }

export function measurementFamilyForBaseUnit(baseUnit) {
  if (baseUnit === 'pieza') return 'unidades'
  return Object.entries(FAMILY_BASE_UNITS).find(([, unit]) => unit === baseUnit)?.[0]
}

export function baseUnitForMeasurementFamily(family) {
  const baseUnit = FAMILY_BASE_UNITS[family]
  if (!baseUnit) validationError('Selecciona una familia de medición válida: peso, volumen o unidades.')
  return baseUnit
}

function numericValue(value, field, { allowZero = false, integer = false } = {}) {
  const number = Number(value)
  if (!Number.isFinite(number) || (allowZero ? number < 0 : number <= 0)) validationError(`${field} debe ser ${allowZero ? 'mayor o igual que cero' : 'mayor que cero'}.`)
  if (integer && !Number.isInteger(number)) validationError(`${field} debe ser un número entero.`)
  return number
}

function countLabels(input) {
  const singular = String(input.countLabelSingular || DEFAULT_COUNT_LABELS.singular).trim()
  const plural = String(input.countLabelPlural || DEFAULT_COUNT_LABELS.plural).trim()
  if (!singular || !plural) validationError('Define las etiquetas singular y plural para las unidades de conteo.')
  return { singular, plural }
}

function normalizePresentation(input, baseUnit, family) {
  if (!input) return null
  const name = String(input.name || '').trim()
  if (!name) validationError('La presentación de compra necesita un nombre.')
  const unit = String(input.unit || baseUnit)
  const quantity = numericValue(input.quantity, 'La equivalencia de compra', { integer: family === 'unidades' })
  if (!areCompatibleUnits(unit, baseUnit)) validationError('La equivalencia de compra debe usar una unidad compatible con el artículo.')
  const normalizedQuantity = convertUnit(quantity, unit, baseUnit)
  if (family === 'unidades' && !Number.isInteger(normalizedQuantity)) validationError('La equivalencia de compra debe ser un número entero.')
  return { name, quantity: normalizedQuantity }
}

export function normalizeInventoryItemInput(input = {}, existingItem = null) {
  const name = String(input.name || '').trim()
  if (!name) validationError('El nombre del artículo es obligatorio.')
  if (!['Ingrediente', 'Suministro'].includes(input.type)) validationError('El tipo debe ser Ingrediente o Suministro.')
  const family = input.measurementFamily || measurementFamilyForBaseUnit(input.baseUnit)
  const baseUnit = baseUnitForMeasurementFamily(family)
  if (input.baseUnit && input.baseUnit !== baseUnit) validationError('La unidad base no corresponde con la familia seleccionada.')
  const quantityPrecision = family === 'unidades' ? 0 : 2
  const minimumStock = numericValue(input.minimumStock ?? input.minStock ?? 0, 'El stock mínimo', { allowZero: true })
  if (family === 'unidades' && !Number.isInteger(minimumStock)) validationError('El stock mínimo de unidades debe ser un número entero.')
  const initialStock = numericValue(input.initialStock ?? 0, 'El stock inicial', { allowZero: true })
  if (family === 'unidades' && !Number.isInteger(initialStock)) validationError('El stock inicial de unidades debe ser un número entero.')
  const labels = countLabels(input)
  const presentationInput = input.purchasePresentation || (input.purchasePresentationName ? { name: input.purchasePresentationName, quantity: input.purchasePresentationQuantity, unit: input.purchasePresentationUnit || baseUnit } : null)
  const purchasePresentation = normalizePresentation(presentationInput, baseUnit, family)
  return {
    name,
    type: input.type,
    measurementFamily: family,
    baseUnit,
    quantityPrecision,
    minimumStock,
    initialStock,
    countLabelSingular: labels.singular,
    countLabelPlural: labels.plural,
    highValue: Boolean(input.highValue),
    expirationTracking: Boolean(input.expirationTracking),
    purchasePresentation,
    existingItem,
  }
}

export function normalizeMovementInput(item, input = {}) {
  if (!item?.baseUnit || !measurementFamilyForBaseUnit(item.baseUnit)) validationError('El artículo no tiene una unidad base válida.')
  if (!['entrada', 'salida'].includes(input.type)) validationError('El tipo de movimiento no es válido.')
  if (input.purchasePresentation) {
    if (!item.purchasePresentation?.quantity) validationError('Este artículo no tiene una presentación de compra configurada.')
    const presentationUnits = numericValue(input.quantity, 'La cantidad de presentaciones', { integer: true })
    return {
      quantity: presentationUnits * item.purchasePresentation.quantity,
      unit: item.baseUnit,
      purchasePresentationName: item.purchasePresentation.name,
      purchasePresentationQuantity: item.purchasePresentation.quantity,
      purchasePresentationUnits: presentationUnits,
    }
  }
  const unit = String(input.unit || item.baseUnit)
  if (!areCompatibleUnits(unit, item.baseUnit)) validationError('La unidad del movimiento no es compatible con el artículo.')
  const quantity = numericValue(input.quantity, 'La cantidad', { integer: measurementFamilyForBaseUnit(item.baseUnit) === 'unidades' })
  if (!validateQuantity(quantity, unit, item.quantityPrecision ?? 2)) validationError('La cantidad no tiene una precisión válida para este artículo.')
  return { quantity: convertUnit(quantity, unit, item.baseUnit), unit: item.baseUnit }
}

export function unitOptionsForItem(item = {}) {
  const family = measurementFamilyForBaseUnit(item.baseUnit)
  if (family === 'peso') return [{ value: 'g', label: 'g' }, { value: 'kg', label: 'kg' }]
  if (family === 'volumen') return [{ value: 'ml', label: 'ml' }, { value: 'L', label: 'L' }]
  if (family === 'unidades') return [{ value: 'pza', label: item.countLabelPlural || DEFAULT_COUNT_LABELS.plural }]
  return []
}
