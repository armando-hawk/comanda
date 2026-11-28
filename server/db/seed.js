import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getConfig } from '../config.js'
import { openDatabase } from './connection.js'
import { migrateDatabase } from './migrate.js'
import { hashPassword } from '../services/passwordService.js'

const now = () => new Date().toISOString()

export async function seedDatabase(database) {
  // Los datos iniciales sólo se insertan cuando la base está vacía y dentro de una transacción.
  const timestamp = now()
  const adminRole = database.prepare('SELECT id FROM roles WHERE id = ?').get('administrador')
  if (adminRole) return { seeded: false, reason: 'already-seeded' }
  database.exec('BEGIN IMMEDIATE')
  try {
    database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('administrador', 'Administrador')
    database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('cajero', 'Cajero')
    database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('cocina', 'Cocina')
    database.prepare('INSERT INTO restaurant_settings (id, payment_policy, kitchen_capacity, banner, updated_at) VALUES (1, ?, ?, ?, ?)').run('after_preparation', 3, 'turno', timestamp)
    const seedPassword = process.env.SEED_ADMIN_PASSWORD
    if (!seedPassword || seedPassword.length < 12) throw new Error('Define SEED_ADMIN_PASSWORD con al menos 12 caracteres para sembrar el administrador de desarrollo.')
    const passwordHash = await hashPassword(seedPassword)
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('user-admin', 'Administrador inicial', 'admin@comanda.local', passwordHash, 'administrador', timestamp, timestamp)
    database.prepare('INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run('category-bebidas', 'Bebidas', timestamp, timestamp)
    database.prepare('INSERT INTO categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run('category-principales', 'Principales', timestamp, timestamp)
    database.prepare('INSERT INTO products (id, category_id, name, price_minor, available, description, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('product-hamburguesa', 'category-principales', 'Hamburguesa de la casa', 14900, 1, 'Carne, pan y vegetales frescos.', timestamp)
    database.prepare('INSERT INTO products (id, category_id, name, price_minor, available, description, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('product-limonada', 'category-bebidas', 'Limonada natural', 4500, 1, 'Limonada preparada al momento.', timestamp)
    const itemInsert = database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, quantity_precision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    itemInsert.run('item-carne', 'Carne molida', 'Ingrediente', 'g', 1000, 0, timestamp, timestamp)
    itemInsert.run('item-pan', 'Pan de hamburguesa', 'Ingrediente', 'pza', 10, 0, timestamp, timestamp)
    itemInsert.run('item-limon', 'Jugo de limón', 'Ingrediente', 'ml', 500, 0, timestamp, timestamp)
    const movementInsert = database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    movementInsert.run('movement-carne-inicial', 'item-carne', 'entrada', 5000, 'g', 'Inventario inicial', timestamp)
    movementInsert.run('movement-pan-inicial', 'item-pan', 'entrada', 30, 'pza', 'Inventario inicial', timestamp)
    movementInsert.run('movement-limon-inicial', 'item-limon', 'entrada', 3000, 'ml', 'Inventario inicial', timestamp)
    database.prepare('INSERT INTO recipes (id, product_id, instructions, updated_at) VALUES (?, ?, ?, ?)').run('recipe-hamburguesa', 'product-hamburguesa', 'Cocinar la carne y montar con el pan.', timestamp)
    database.prepare('INSERT INTO recipe_ingredients (recipe_id, item_id, quantity, unit) VALUES (?, ?, ?, ?)').run('recipe-hamburguesa', 'item-carne', 180, 'g')
    database.prepare('INSERT INTO recipe_ingredients (recipe_id, item_id, quantity, unit) VALUES (?, ?, ?, ?)').run('recipe-hamburguesa', 'item-pan', 1, 'pza')
    database.prepare('INSERT INTO recipes (id, product_id, instructions, updated_at) VALUES (?, ?, ?, ?)').run('recipe-limonada', 'product-limonada', 'Servir fría.', timestamp)
    database.prepare('INSERT INTO recipe_ingredients (recipe_id, item_id, quantity, unit) VALUES (?, ?, ?, ?)').run('recipe-limonada', 'item-limon', 250, 'ml')
    database.exec('COMMIT')
    return { seeded: true }
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const database = openDatabase(getConfig().databaseFile)
  migrateDatabase(database)
  seedDatabase(database)
    .then((result) => console.log(result.seeded ? 'Datos iniciales creados.' : 'La base ya tenía datos; no se modificó.'))
    .catch((error) => { console.error(error.message); process.exitCode = 1 })
    .finally(() => database.close())
}
