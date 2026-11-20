export const roleLandingRoutes = {
  administrador: '/dashboard',
  cajero: '/caja',
  cocina: '/cocina',
}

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
