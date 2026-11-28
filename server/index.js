import { getConfig } from './config.js'
import { createApp } from './app.js'
import { openDatabase } from './db/connection.js'
import { migrateDatabase } from './db/migrate.js'
import { createAuthRouter } from './routes/auth.js'
import { createUsersRouter } from './routes/users.js'
import { createCatalogRouter } from './routes/catalog.js'
import { createInventoryRouter } from './routes/inventory.js'
import { createSettingsRouter } from './routes/settings.js'
import { createShiftsRouter } from './routes/shifts.js'
import { createOrdersRouter } from './routes/orders.js'
import { createKitchenRouter } from './routes/kitchen.js'
import { createRecipesRouter } from './routes/recipes.js'
import { createReplenishmentRouter } from './routes/replenishment.js'
import { createReportsRouter } from './routes/reports.js'
import { startExpirationService } from './services/expirationService.js'
import { startServer } from './startServer.js'

const config = getConfig()
// El arranque prepara la base de datos antes de exponer cualquier ruta operativa.
const database = openDatabase(config.databaseFile)
migrateDatabase(database)
const stopExpirationService = startExpirationService(database)
const app = createApp({ database, config, routes: [{ path: '/api/auth', router: createAuthRouter(database) }, { path: '/api/users', router: createUsersRouter(database) }, { path: '/api/catalog', router: createCatalogRouter(database) }, { path: '/api/inventory', router: createInventoryRouter(database) }, { path: '/api/settings', router: createSettingsRouter(database) }, { path: '/api/shifts', router: createShiftsRouter(database) }, { path: '/api/orders', router: createOrdersRouter(database) }, { path: '/api/kitchen', router: createKitchenRouter(database) }, { path: '/api/recipes', router: createRecipesRouter(database) }, { path: '/api/replenishment', router: createReplenishmentRouter(database) }, { path: '/api/reports', router: createReportsRouter(database) }] })
let server
let shuttingDown = false
// El cierre ordenado detiene tareas periódicas, servidor y conexión SQLite.
const shutdown = () => {
  if (shuttingDown) return
  shuttingDown = true
  stopExpirationService()
  if (!server) { database.close(); process.exit(0); return }
  server.close(() => { database.close(); process.exit(0) })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
startServer({ app, port: config.port, onStartupError: () => { stopExpirationService(); database.close() } })
  .then((startedServer) => { server = startedServer })
  .catch((error) => { console.error(error.message); process.exitCode = 1 })
