import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from './app.js'

describe('API base', () => {
  let server

  afterEach(async () => { if (server) await new Promise((resolve) => server.close(resolve)) })

  it('expone salud sin servir archivos de SQLite', async () => {
    const app = createApp({ config: { sessionSecret: 'test-secret', nodeEnv: 'test' } })
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    const address = server.address()
    const health = await fetch(`http://127.0.0.1:${address.port}/api/health`)
    expect(health.status).toBe(200)
    expect(await health.json()).toEqual({ ok: true })
    const databaseFile = await fetch(`http://127.0.0.1:${address.port}/server/data/comanda.sqlite`)
    expect(databaseFile.status).toBe(404)
  })
})
