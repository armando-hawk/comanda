import { describe, expect, it } from 'vitest'
import { openDatabase } from './connection.js'
import { migrateDatabase } from './migrate.js'

describe('migraciones SQLite', () => {
  it('crea un esquema relacional y puede ejecutarse dos veces', () => {
    const database = openDatabase(':memory:')
    migrateDatabase(database)
    migrateDatabase(database)
    expect(database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'orders'").get().name).toBe('orders')
    expect(database.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get().count).toBe(4)
    expect(database.prepare("SELECT COUNT(*) AS count FROM pragma_table_info('orders') WHERE name = 'notes'").get().count).toBe(1)
    expect(database.prepare('PRAGMA foreign_keys').get().foreign_keys).toBe(1)
    database.close()
  })
})
