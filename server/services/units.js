// Cada familia usa una unidad común para convertir recetas y movimientos sin perder precisión.
const groups = { masa: { g: 1, kg: 1000 }, volumen: { ml: 1, L: 1000 }, pieza: { pieza: 1, pza: 1 } }

function unitGroup(unit) { return Object.entries(groups).find(([, units]) => unit in units)?.[0] }

export function areCompatibleUnits(first, second) { return Boolean(unitGroup(first) && unitGroup(first) === unitGroup(second)) }

export function convertUnit(quantity, from, to) {
  // Las unidades faltantes o incompatibles se rechazan explícitamente para no falsear el stock.
  if (!from) throw new Error('No se puede convertir: unidad origen no definida.')
  if (!to) throw new Error('No se puede convertir: unidad destino no definida.')
  const first = unitGroup(from); const second = unitGroup(to)
  if (!first || first !== second) throw new Error(`No se puede convertir ${from} a ${to}.`)
  return quantity * groups[first][from] / groups[second][to]
}

export function validateQuantity(quantity, unit, precision = 2) {
  const value = Number(quantity)
  if (!Number.isFinite(value) || value <= 0) return false
  if (unitGroup(unit) === 'pieza' && !Number.isInteger(value)) return false
  return Number(value.toFixed(precision)) === value
}
