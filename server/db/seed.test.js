import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from './connection.js'
import { migrateDatabase } from './migrate.js'
import { seedDatabase } from './seed.js'

describe('seed explícito', () => {
  let database
  afterEach(() => database?.close())
  it('persiste los datos iniciales y no los duplica', () => {
    database = openDatabase(':memory:'); migrateDatabase(database)
    const previous = process.env.SEED_ADMIN_PASSWORD
    process.env.SEED_ADMIN_PASSWORD = 'Local-Verification-2026-11-09!'
    try {
      expect(seedDatabase(database).seeded).toBe(true)
      expect(seedDatabase(database).seeded).toBe(false)
      expect(database.prepare('SELECT COUNT(*) AS count FROM users').get().count).toBe(1)
    } finally {
      process.env.SEED_ADMIN_PASSWORD = previous
    }
  })
})
