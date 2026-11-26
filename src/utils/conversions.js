const UNIT_GROUPS = {
  masa: { g: 1, kg: 1000 },
  volumen: { ml: 1, L: 1000 },
  pieza: { pieza: 1, pza: 1 },
}

function unitGroup(unit) {
  return Object.entries(UNIT_GROUPS).find(([, units]) => unit in units)?.[0]
}

export function convertUnit(quantity, from, to) {
  const fromGroup = unitGroup(from)
  const toGroup = unitGroup(to)
  if (!fromGroup || !toGroup || fromGroup !== toGroup) {
    throw new Error(`No se puede convertir ${from} a ${to}.`)
  }
  return quantity * UNIT_GROUPS[fromGroup][from] / UNIT_GROUPS[toGroup][to]
}

export function areCompatibleUnits(first, second) {
  return unitGroup(first) !== undefined && unitGroup(first) === unitGroup(second)
}

export function unitOptionsForItem(item = {}) {
  const unit = item.unit || item.baseUnit
  const group = unitGroup(unit)
  if (group === 'masa') return [{ value: 'g', label: 'g' }, { value: 'kg', label: 'kg' }]
  if (group === 'volumen') return [{ value: 'ml', label: 'ml' }, { value: 'L', label: 'L' }]
  if (group === 'pieza') return [{ value: 'pza', label: item.countLabelPlural || 'piezas' }]
  return []
}
