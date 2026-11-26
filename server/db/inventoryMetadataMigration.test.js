import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { fileURLToPath } from 'node:url'
import { openDatabase } from './connection.js'
import { migrateDatabase } from './migrate.js'

const schemaDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema')

describe('migración de metadata de inventario', () => {
  it('agrega defaults compatibles sin cambiar existencias ni referencias históricas', () => {
    const database = openDatabase(':memory:')
    database.exec(fs.readFileSync(path.join(schemaDirectory, '001_initial.sql'), 'utf8'))
    database.exec(fs.readFileSync(path.join(schemaDirectory, '002_order_notes.sql'), 'utf8'))
    database.exec('CREATE TABLE schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)')
    database.exec("INSERT INTO schema_migrations (version, applied_at) VALUES ('001_initial.sql', '2026-01-01T00:00:00.000Z'), ('002_order_notes.sql', '2026-01-01T00:00:00.000Z')")
    const now = '2026-01-01T00:00:00.000Z'
    database.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run('administrador', 'Administrador')
    database.prepare('INSERT INTO users (id, name, email, password_hash, role_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('admin', 'Admin', 'admin@test.local', 'hash', 'administrador', now, now)
    database.prepare('INSERT INTO inventory_items (id, name, type, base_unit, minimum_stock, quantity_precision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('cheese', 'Queso', 'Ingrediente', 'pza', 5, 0, now, now)
    database.prepare('INSERT INTO inventory_movements (id, item_id, type, quantity, unit, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('movement', 'cheese', 'entrada', 20, 'pza', 'Histórico', now)

    migrateDatabase(database)
    const item = database.prepare('SELECT id, base_unit AS baseUnit, minimum_stock AS minimumStock, count_label_singular AS singular, count_label_plural AS plural, purchase_presentation_name AS presentationName, purchase_presentation_quantity AS presentationQuantity FROM inventory_items WHERE id = ?').get('cheese')
    const movement = database.prepare('SELECT quantity, unit, reason, purchase_presentation_name AS presentationName FROM inventory_movements WHERE id = ?').get('movement')
    const columns = database.prepare("SELECT name FROM pragma_table_info('inventory_items') WHERE name IN ('count_label_singular', 'count_label_plural', 'purchase_presentation_name', 'purchase_presentation_quantity') ORDER BY name").all().map((row) => row.name)

    expect(columns).toEqual(['count_label_plural', 'count_label_singular', 'purchase_presentation_name', 'purchase_presentation_quantity'])
    expect(item).toEqual({ id: 'cheese', baseUnit: 'pza', minimumStock: 5, singular: 'pieza', plural: 'piezas', presentationName: null, presentationQuantity: null })
    expect(movement).toEqual({ quantity: 20, unit: 'pza', reason: 'Histórico', presentationName: null })
    expect(database.prepare('SELECT COUNT(*) AS count FROM inventory_movements WHERE item_id = ?').get('cheese').count).toBe(1)
    expect(database.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get().count).toBe(4)

    migrateDatabase(database)
    expect(database.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get().count).toBe(4)
    database.close()
  })
})
