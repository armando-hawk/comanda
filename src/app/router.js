const titles = { '/': 'Resumen operativo', '/caja': 'Caja y pedidos', '/cocina': 'Pantalla de cocina', '/catalogo': 'Catálogo', '/inventario': 'Inventario y almacén', '/recetas': 'Recetas y consumo', '/administracion': 'Administración mínima', '/acceso': 'Acceso de personal' }

export function currentRoute() { const route = (window.location.hash.replace(/^#/, '') || '/').split('?')[0]; return titles[route] ? route : '/' }
export function navigate(path) { window.location.hash = path }
export function pageTitle(path) { return titles[path] || titles['/'] }
export function startRouter(onRoute) { const listener = () => onRoute(currentRoute()); window.addEventListener('hashchange', listener); listener(); return () => window.removeEventListener('hashchange', listener) }
