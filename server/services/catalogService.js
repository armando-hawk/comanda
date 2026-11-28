import { availableStockFor } from './inventoryService.js'
import { convertUnit } from './units.js'

function recipeLines(database, productId) {
  return database.prepare(`SELECT recipe_ingredients.item_id AS itemId, recipe_ingredients.quantity, recipe_ingredients.unit,
    inventory_items.id AS inventoryItemId, inventory_items.name AS itemName, inventory_items.base_unit AS baseUnit
    FROM recipes JOIN recipe_ingredients ON recipe_ingredients.recipe_id = recipes.id
    LEFT JOIN inventory_items ON inventory_items.id = recipe_ingredients.item_id
    WHERE recipes.product_id = ? ORDER BY recipe_ingredients.rowid`).all(productId)
}

function recipeCompleteness(database, productId) {
  // Una receta sólo es completa si todos sus insumos existen y sus unidades son compatibles.
  const lines = recipeLines(database, productId)
  if (!lines.length) return { lines, complete: false, reason: 'sin_receta' }
  const complete = lines.every((line) => {
    const quantity = Number(line.quantity)
    if (!line.inventoryItemId || !line.baseUnit || !Number.isFinite(quantity) || quantity <= 0) return false
    try { const converted = convertUnit(quantity, line.unit, line.baseUnit); return Number.isFinite(converted) && converted > 0 } catch (_error) { return false }
  })
  return { lines, complete, reason: complete ? null : 'receta_incompleta' }
}

function incompleteAvailability(reason = 'sin_receta') {
  return { available: false, availabilityStatus: 'sin_receta', availabilityReason: reason, maxPreparable: 0, hasCompleteRecipe: false }
}

export function getProductAvailability(database, product) {
  // La disponibilidad combina control manual, receta válida y cantidad preparable según stock.
  const recipe = recipeCompleteness(database, product.id)
  if (Boolean(product.archived)) return { available: false, availabilityStatus: 'archivado', availabilityReason: 'archivado', maxPreparable: 0, hasCompleteRecipe: recipe.complete }
  if (!Boolean(product.available)) return { available: false, availabilityStatus: 'deshabilitado', availabilityReason: 'manual', maxPreparable: 0, hasCompleteRecipe: recipe.complete }
  if (!recipe.complete) return { available: false, availabilityStatus: 'sin_receta', availabilityReason: recipe.reason, maxPreparable: 0, hasCompleteRecipe: false }
  const { lines } = recipe
  let maxPreparable = Infinity
  try {
    for (const line of lines) {
      const quantity = Number(line.quantity)
      if (!line.inventoryItemId || !Number.isFinite(quantity) || quantity <= 0 || !line.baseUnit) return incompleteAvailability('receta_incompleta')
      const required = convertUnit(quantity, line.unit, line.baseUnit)
      if (!Number.isFinite(required) || required <= 0) return incompleteAvailability('receta_incompleta')
      const stock = availableStockFor(database, { id: line.inventoryItemId, name: line.itemName, baseUnit: line.baseUnit })
      maxPreparable = Math.min(maxPreparable, Math.floor((stock + 0.000001) / required))
    }
  } catch (_error) {
    return incompleteAvailability('receta_incompleta')
  }
  const normalizedCapacity = Number.isFinite(maxPreparable) ? Math.max(0, maxPreparable) : 0
  return normalizedCapacity > 0
    ? { available: true, availabilityStatus: 'disponible', availabilityReason: null, maxPreparable: normalizedCapacity, hasCompleteRecipe: true }
    : { available: false, availabilityStatus: 'sin_stock', availabilityReason: 'inventario', maxPreparable: 0, hasCompleteRecipe: true }
}

function serializeProduct(database, product) {
  // El catálogo expone razones legibles para que caja no dependa de reglas internas.
  const availability = getProductAvailability(database, product)
  return {
    id: product.id,
    name: product.name,
    priceMinor: product.price_minor,
    available: availability.available,
    manualAvailable: Boolean(product.available),
    archived: Boolean(product.archived),
    availabilityStatus: availability.availabilityStatus,
    availabilityReason: availability.availabilityReason,
    maxPreparable: availability.maxPreparable,
    hasCompleteRecipe: availability.hasCompleteRecipe,
    description: product.description,
    categoryId: product.category_id,
    category: product.category,
  }
}

export function getCatalogProducts(database) {
  return database.prepare(`SELECT products.id, products.name, products.price_minor, products.available, products.archived, products.description,
    products.category_id, categories.name AS category FROM products JOIN categories ON categories.id = products.category_id
    WHERE products.archived = 0 ORDER BY products.updated_at DESC`).all().map((product) => serializeProduct(database, product))
}

export function getCatalogProduct(database, productId) {
  const product = database.prepare(`SELECT products.id, products.name, products.price_minor, products.available, products.archived, products.description,
    products.category_id, categories.name AS category FROM products JOIN categories ON categories.id = products.category_id WHERE products.id = ?`).get(productId)
  return product ? serializeProduct(database, product) : null
}
