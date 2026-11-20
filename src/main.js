import { createApiStore } from './app/apiStore'
import { currentRoute, startRouter } from './app/router'
import { renderShell } from './components/layout'
import Dashboard from './pages/Dashboard'
import CajaPedidos from './pages/CajaPedidos'
import Cocina from './pages/Cocina'
import Catalogo from './pages/Catalogo'
import Inventario from './pages/Inventario'
import Recetas from './pages/Recetas'
import Administracion from './pages/Administracion'
import Acceso from './pages/Acceso'
import './styles/global.css'

const store = createApiStore()
const root = document.querySelector('#root')
const pages = { '/': Dashboard, '/caja': CajaPedidos, '/cocina': Cocina, '/catalogo': Catalogo, '/inventario': Inventario, '/recetas': Recetas, '/administracion': Administracion, '/acceso': Acceso }
const allowedRoutes = { administrador: ['/', '/caja', '/cocina', '/catalogo', '/inventario', '/recetas', '/administracion'], cajero: ['/', '/caja', '/inventario'], cocina: ['/', '/cocina', '/recetas'] }

function render(route = currentRoute()) {
  const state = store.getState()
  if (state.status === 'loading') { root.replaceChildren(document.createTextNode('Cargando operación…')); return }
  if (!state.user && route !== '/acceso') { window.location.hash = '#/acceso'; return }
  if (state.user && route === '/acceso') { window.location.hash = '#/'; return }
  if (state.user && !allowedRoutes[state.user.role]?.includes(route)) { window.location.hash = state.user.role === 'cajero' ? '#/caja' : state.user.role === 'cocina' ? '#/cocina' : '#/'; return }
  const Page = pages[route] || Dashboard
  if (route === '/acceso') { const accessRoot = document.createElement('div'); Page(accessRoot, store); root.replaceChildren(accessRoot) } else root.replaceChildren(renderShell(store, route, (container) => Page(container, store)))
  document.title = `Comanda · ${route === '/' ? 'Resumen operativo' : route.slice(1).replace('-', ' ')}`
}

store.subscribe(() => render())
startRouter((route) => render(route))
store.refresh()
