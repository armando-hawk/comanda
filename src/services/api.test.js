import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, loadCsrf } from './api'

function response(status, payload, extra = {}) {
  return { ok: status >= 200 && status < 300, status, json: vi.fn().mockResolvedValue(payload), blob: vi.fn().mockResolvedValue(extra.blob || new Blob(['pdf'])), headers: extra.headers || new Headers() }
}

describe('cliente API y CSRF', () => {
  afterEach(() => vi.restoreAllMocks())

  it('recupera un token CSRF obsoleto y reintenta una sola vez la mutación', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response(200, { csrfToken: 'token-inicial' }))
      .mockResolvedValueOnce(response(403, { error: { code: 'CSRF_INVALID', message: 'La sesión no autorizó esta acción.' } }))
      .mockResolvedValueOnce(response(200, { csrfToken: 'token-fresco' }))
      .mockResolvedValueOnce(response(201, { movementId: 'movement-1' }))

    await loadCsrf()
    await expect(api.addMovement({ itemId: 'item-1', type: 'entrada', quantity: 2, unit: 'g' })).resolves.toEqual({ movementId: 'movement-1' })
    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(fetchMock.mock.calls[1][1].headers['x-csrf-token']).toBe('token-inicial')
    expect(fetchMock.mock.calls[3][1].headers['x-csrf-token']).toBe('token-fresco')
  })

  it('descarga el reporte PDF binario y conserva el nombre enviado por el servidor', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response(200, null, { headers: new Headers({ 'content-disposition': 'attachment; filename="comanda-reporte-datos-2026-11-22.pdf"', 'content-type': 'application/pdf' }) }))
    const result = await api.downloadDatabaseReport()
    expect(fetchMock).toHaveBeenCalledWith('/api/reports/database.pdf', { credentials: 'include' })
    expect(result.filename).toBe('comanda-reporte-datos-2026-11-22.pdf')
    expect(result.blob).toBeInstanceOf(Blob)
  })
})
