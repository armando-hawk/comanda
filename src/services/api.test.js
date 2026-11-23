import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'

describe('cliente API de autenticación', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ user: null }),
    }))
  })

  it('usa una URL relativa para conservar el mismo origen del frontend', async () => {
    await api.me()

    expect(fetch).toHaveBeenCalledWith('/api/auth/me', expect.objectContaining({ credentials: 'include' }))
  })
})
