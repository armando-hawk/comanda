import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export function getConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development'
  if (nodeEnv === 'production' && !env.SESSION_SECRET) throw new Error('SESSION_SECRET es obligatorio en producción.')
  return {
    port: Number(env.PORT || 3000),
    databaseFile: env.SQLITE_FILE || path.join(projectRoot, 'server', 'data', 'comanda.sqlite'),
    sessionSecret: env.SESSION_SECRET || 'development-only-change-me',
    nodeEnv,
  }
}
