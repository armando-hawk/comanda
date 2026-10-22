import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { currentRoute, navigate, pageTitle } from '../app/router'

const links = [
  ['/', 'Resumen', 'dashboard', ['Administrador', 'Cajero', 'Cocina']],
  ['/caja', 'Caja y pedidos', 'clipboard', ['Administrador', 'Cajero']],
  ['/cocina', 'Cocina', 'cooking', ['Administrador', 'Cajero', 'Cocina']],
  ['/catalogo', 'Catálogo', 'utensils', ['Administrador']],
  ['/inventario', 'Inventario', 'package', ['Administrador']],
  ['/recetas', 'Recetas', 'basket', ['Administrador']],
  ['/administracion', 'Administración', 'settings', ['Administrador']],
]

export function renderShell(store, route, renderPage) {
  const state = store.getState()
  const activeCount = state.data.orders.filter((order) => ['pendiente', 'en_preparacion'].includes(order.status)).length
  const app = el('div', { class: 'app-shell' })
  const sidebar = el('aside', { class: 'sidebar' })
  const closeSidebar = () => { sidebar.classList.remove('sidebar-open'); scrim.classList.remove('sidebar-scrim-visible') }
  const scrim = el('button', { class: 'sidebar-scrim', 'aria-label': 'Cerrar menú', onClick: closeSidebar })
  const nav = el('nav', { class: 'nav-list', 'aria-label': 'Navegación principal' })
  links.filter(([, , , roles]) => roles.includes(state.role)).forEach(([path, label, iconName]) => nav.append(el('a', { class: `nav-item ${route === path ? 'nav-item-active' : ''}`, href: `#${path}` }, [icon(iconName, 19), el('span', { text: label })])))
  sidebar.append(el('div', { class: 'brand' }, [el('div', { class: 'brand-mark' }, [icon('chef', 22)]), el('div', {}, [el('strong', { text: 'comanda' }), el('span', { text: 'operaciones simples' })]), el('button', { class: 'sidebar-close', 'aria-label': 'Cerrar menú', onClick: closeSidebar }, [icon('close', 18)])]), el('div', { class: 'sidebar-caption', text: 'Menú principal' }), nav, el('div', { class: 'sidebar-bottom' }, [el('div', { class: 'tip-card' }, [el('div', { class: 'tip-icon' }, [icon('chef', 17)]), el('strong', { text: 'Buen turno, equipo' }), el('p', { text: 'Recuerda revisar el stock bajo antes de abrir.' })]), el('div', { class: 'version', text: 'Demo académica · Fase 1' })]))
  const mobileMenu = el('button', { class: 'mobile-menu', 'aria-label': 'Abrir menú', onClick: () => { sidebar.classList.add('sidebar-open'); scrim.classList.add('sidebar-scrim-visible') } }, [icon('dashboard', 22)])
  const select = el('select', { 'aria-label': 'Cambiar vista de demostración' }, ['Administrador', 'Cajero', 'Cocina'].map((roleName) => el('option', { value: roleName, text: roleName })))
  select.value = state.role; select.addEventListener('change', () => store.setRole(select.value))
  const topbar = el('header', { class: 'topbar' }, [mobileMenu, el('div', { class: 'breadcrumb' }, [el('span', { text: 'Comanda' }), el('span', { text: '/' }), el('strong', { text: pageTitle(route) })]), el('div', { class: 'topbar-actions' }, [el('div', { class: 'demo-select' }, [el('span', { class: 'demo-label', text: 'Vista demo' }), select, icon('arrow', 15)]), el('button', { class: 'icon-button notification', 'aria-label': `Notificaciones: ${activeCount} pedidos activos` }, [icon('bell', 19), activeCount ? el('span', { text: activeCount }) : null]), el('div', { class: 'user-chip' }, [el('div', { class: 'avatar', text: 'ML' }), el('div', { class: 'user-details' }, [el('strong', { text: 'Mariana López' }), el('span', { text: state.role })])])])])
  const page = el('div', { class: 'page-wrap' }); renderPage(page)
  const footer = el('footer', { class: 'app-footer' }, [el('span', { text: 'Los datos se guardan sólo en este navegador para la demostración.' }), route === '/administracion' ? el('button', { class: 'text-button', onClick: () => window.confirm('¿Restaurar los datos iniciales de la demostración?') && store.restoreDemo() }, [icon('rotate', 14), ' Restaurar demo']) : el('span', { text: 'Comanda · Fase 1' })])
  const main = el('main', { class: 'main-content', id: 'contenido-principal' }, [el('a', { class: 'skip-link', href: '#contenido-principal', text: 'Saltar al contenido' }), topbar, page, footer])
  app.append(sidebar, scrim, main)
  if (state.toast) app.append(el('div', { class: `toast toast-${state.toast.type}`, role: 'status', 'aria-live': 'polite', text: state.toast.message }))
  return app
}

export { currentRoute, navigate }
