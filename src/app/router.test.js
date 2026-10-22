import { describe, expect, it, beforeEach } from 'vitest'
import { currentRoute, pageTitle } from './router'

describe('navegación hash', () => {
  beforeEach(() => { globalThis.window = { location: { hash: '#/inventario' } } })

  it('lee rutas conocidas sin recargar la página', () => {
    expect(currentRoute()).toBe('/inventario')
    expect(pageTitle('/inventario')).toBe('Inventario y almacén')
  })

  it('conserva la página base cuando la ruta tiene parámetros', () => {
    window.location.hash = '#/recetas?producto=product-burger'
    expect(currentRoute()).toBe('/recetas')
  })

  it('redirige conceptualmente rutas desconocidas al dashboard', () => {
    window.location.hash = '#/no-existe'
    expect(currentRoute()).toBe('/')
  })
})
