import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { startServer } from './startServer.js'

function fakeApp() {
  const server = new EventEmitter()
  server.close = vi.fn((callback) => callback?.())
  return { server, listen: vi.fn(() => server) }
}

describe('arranque de Express', () => {
  it('confirma que el puerto escucha antes de informar que la API está disponible', async () => {
    const app = fakeApp()
    const logger = { log: vi.fn() }
    const promise = startServer({ app, port: 4310, logger })
    expect(logger.log).not.toHaveBeenCalled()
    app.server.emit('listening')
    await expect(promise).resolves.toBe(app.server)
    expect(logger.log).toHaveBeenCalledWith('Comanda API escuchando en http://localhost:4310')
  })

  it('rechaza un puerto ocupado, ejecuta la limpieza y conserva el código EADDRINUSE', async () => {
    const app = fakeApp()
    const cleanup = vi.fn()
    const promise = startServer({ app, port: 4311, onStartupError: cleanup })
    const original = Object.assign(new Error('listen EADDRINUSE'), { code: 'EADDRINUSE' })
    app.server.emit('error', original)
    await expect(promise).rejects.toMatchObject({ code: 'EADDRINUSE', message: 'El puerto 4311 ya está en uso.' })
    expect(cleanup).toHaveBeenCalledOnce()
  })
})
