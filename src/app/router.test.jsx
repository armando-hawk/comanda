import { describe, expect, it } from 'vitest'
import { routeForRole } from './router'

describe('rutas React de Comanda', () => {
  it('envía cada rol a su módulo inicial', () => {
    expect(routeForRole('administrador')).toBe('/dashboard')
    expect(routeForRole('cajero')).toBe('/caja')
    expect(routeForRole('cocina')).toBe('/cocina')
  })
})
