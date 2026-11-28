export const roleLandingRoutes = {
  administrador: '/dashboard',
  cajero: '/caja',
  cocina: '/cocina',
}

// Cada rol tiene una pantalla inicial y un título estable para la navegación.
export const routeForRole = (role) => roleLandingRoutes[role] || '/login'

const titles = {
  '/dashboard': 'Resumen operativo',
  '/caja': 'Caja y pedidos',
  '/cocina': 'Pantalla de cocina',
  '/catalogo': 'Catálogo',
  '/inventario': 'Inventario y almacén',
  '/recetas': 'Recetas y consumo',
  '/administracion': 'Administración',
}

export const pageTitleForPath = (path) => titles[path] || 'Comanda'
