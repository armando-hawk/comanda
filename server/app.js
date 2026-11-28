import express from 'express'
import session from 'express-session'
import { getConfig } from './config.js'
import { errorHandler } from './errors.js'
import { createSqliteSessionStore } from './auth/sessionStore.js'

export function createApp({ database, config = getConfig(), routes = [] } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '100kb' }))
  // Las sesiones se guardan en SQLite para conservar la autenticación entre solicitudes.
  app.use(session({
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: config.nodeEnv === 'production', maxAge: 8 * 60 * 60 * 1000 },
    store: database ? createSqliteSessionStore(database) : undefined,
  }))
  app.get('/api/health', (_request, response) => response.json({ ok: true }))
  routes.forEach((route) => app.use(route.path, route.router))
  // Todas las excepciones de las rutas terminan en un único formateador de errores.
  app.use(errorHandler)
  return app
}
