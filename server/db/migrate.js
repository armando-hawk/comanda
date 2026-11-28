import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getConfig } from '../config.js'
import { openDatabase } from './connection.js'

const schemaDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema')

export function migrateDatabase(database) {
  // Las migraciones ordenadas e idempotentes permiten actualizar la misma base sin recrearla.
  database.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)')
  const applied = new Set(database.prepare('SELECT version FROM schema_migrations').all().map((row) => row.version))
  const migrations = fs.readdirSync(schemaDirectory).filter((file) => file.endsWith('.sql')).sort()
  for (const file of migrations) {
    if (applied.has(file)) continue
    const transaction = database.createSession()
    try {
      database.exec(fs.readFileSync(path.join(schemaDirectory, file), 'utf8'))
      database.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(file, new Date().toISOString())
    } finally {
      transaction.close()
    }
  }
  return database
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const database = openDatabase(getConfig().databaseFile)
  migrateDatabase(database)
  database.close()
  console.log('SQLite inicializado.')
}
