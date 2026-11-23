import { convertUnit } from './units.js'

export function stockFor(database, item) {
  if (!item?.id || !item.baseUnit) throw new Error(`El artículo ${item?.name || item?.id || 'desconocido'} no tiene unidad base válida.`)
  const movements = database.prepare('SELECT quantity, unit, type FROM inventory_movements WHERE item_id = ?').all(item.id)
  return movements.reduce((stock, movement) => {
    const quantity = convertUnit(movement.quantity, movement.unit, item.baseUnit)
    return stock + (movement.type === 'entrada' ? quantity : -quantity)
  }, 0)
}
