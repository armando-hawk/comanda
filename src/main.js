import { createStore } from './app/store'
import { currentRoute, startRouter } from './app/router'
import { renderShell } from './components/layout'
import Dashboard from './pages/Dashboard'
import CajaPedidos from './pages/CajaPedidos'
import Cocina from './pages/Cocina'
import Catalogo from './pages/Catalogo'
import Inventario from './pages/Inventario'
import Recetas from './pages/Recetas'
import Administracion from './pages/Administracion'
import './styles/global.css'

const store = createStore()
const root = document.querySelector('#root')
const pages = { '/': Dashboard, '/caja': CajaPedidos, '/cocina': Cocina, '/catalogo': Catalogo, '/inventario': Inventario, '/recetas': Recetas, '/administracion': Administracion }

function render(route = currentRoute()) {
  const Page = pages[route] || Dashboard
  root.replaceChildren(renderShell(store, route, (container) => Page(container, store)))
  document.title = `Comanda · ${route === '/' ? 'Resumen operativo' : route.slice(1).replace('-', ' ')}`
}

store.subscribe(() => render())
startRouter((route) => render(route))
