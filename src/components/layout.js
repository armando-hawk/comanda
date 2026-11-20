import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { currentRoute, navigate, pageTitle } from '../app/router'

const links = [
  ['/', 'Resumen', 'dashboard', ['administrador', 'cajero', 'cocina']],
  ['/caja', 'Caja y pedidos', 'clipboard', ['administrador', 'cajero']],
  ['/cocina', 'Cocina', 'cooking', ['administrador', 'cocina']],
  ['/catalogo', 'Catálogo', 'utensils', ['administrador']],
  ['/inventario', 'Inventario', 'package', ['administrador', 'cajero']],
  ['/recetas', 'Recetas', 'basket', ['administrador', 'cocina']],
  ['/administracion', 'Administración', 'settings', ['administrador']],
]

let sidebarCollapsed = false
let clearClock = null

export function renderShell(store, route, renderPage) {
  clearClock?.()
  const state = store.getState(); const role = state.user?.role || 'cajero'
  const activeCount = state.data.orders.filter((order) => ['pendiente', 'en_preparacion'].includes(order.status)).length
  const app = el('div', { class: 'app-shell' })
  const sidebar = el('aside', { class: 'sidebar' })
  const closeSidebar = () => { sidebar.classList.remove('sidebar-open'); scrim.classList.remove('sidebar-scrim-visible') }
  const scrim = el('button', { class: 'sidebar-scrim', 'aria-label': 'Cerrar menú', onClick: closeSidebar })
  const nav = el('nav', { class: 'nav-list', 'aria-label': 'Navegación principal' })
  links.filter(([, , , roles]) => roles.includes(role)).forEach(([path, label, iconName]) => nav.append(el('a', { class: `nav-item ${route === path ? 'nav-item-active' : ''}`, href: `#${path}` }, [icon(iconName, 19), el('span', { text: label })])))
  const collapse = el('button', { class: 'sidebar-collapse', 'aria-label': sidebarCollapsed ? 'Expandir navegación' : 'Colapsar navegación', 'aria-expanded': String(!sidebarCollapsed), onClick: () => { sidebarCollapsed = !sidebarCollapsed; sidebar.classList.toggle('sidebar-collapsed', sidebarCollapsed); collapse.setAttribute('aria-label', sidebarCollapsed ? 'Expandir navegación' : 'Colapsar navegación'); collapse.setAttribute('aria-expanded', String(!sidebarCollapsed)) } }, [icon('arrow', 16)]); const brand = el('div', { class: 'brand' }, [el('div', { class: 'brand-mark' }, [icon('chef', 22)]), el('div', { class: 'brand-copy' }, [el('strong', { text: 'comanda' }), el('span', { text: 'operaciones simples' })]), collapse, el('button', { class: 'sidebar-close', 'aria-label': 'Cerrar menú', onClick: closeSidebar }, [icon('close', 18)])]); sidebar.append(brand, el('div', { class: 'sidebar-caption', text: 'Menú principal' }), nav, el('div', { class: 'sidebar-bottom' }, [el('div', { class: 'tip-card' }, [el('div', { class: 'tip-icon' }, [icon('chef', 17)]), el('strong', { text: 'Buen turno, equipo' }), el('p', { text: 'Recuerda revisar el stock bajo antes de abrir.' })]), el('div', { class: 'version', text: 'Demo académica · Fase 1' })]))
  if (sidebarCollapsed) sidebar.classList.add('sidebar-collapsed')
  nav.querySelectorAll?.('.nav-item').forEach((item) => item.title = item.textContent.trim())
  const mobileMenu = el('button', { class: 'mobile-menu', 'aria-label': 'Abrir menú', onClick: () => { sidebar.classList.add('sidebar-open'); scrim.classList.add('sidebar-scrim-visible') } }, [icon('dashboard', 22)])
  const clock = el('time', { class: 'nav-clock', dateTime: new Date().toISOString(), 'aria-label': 'Hora local' }); const updateClock = () => { const now = new Date(); clock.textContent = new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now); clock.dateTime = now.toISOString() }; updateClock(); const timer = window.setInterval(updateClock, 1000); clearClock = () => window.clearInterval(timer)
  const userName = state.user?.name || 'Usuario'; const initials = userName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase(); const topbar = el('header', { class: 'topbar' }, [mobileMenu, el('div', { class: 'breadcrumb' }, [el('span', { text: 'Comanda' }), el('span', { text: '/' }), el('strong', { text: pageTitle(route) })]), el('div', { class: 'topbar-actions' }, [clock, el('button', { class: 'icon-button notification', 'aria-label': `Pedidos activos: ${activeCount}` }, [icon('bell', 19), activeCount ? el('span', { text: activeCount }) : null]), el('div', { class: 'user-chip' }, [el('div', { class: 'avatar', text: initials }), el('div', { class: 'user-details' }, [el('strong', { text: userName }), el('span', { text: role })]), el('button', { class: 'text-button', onClick: () => store.logout(), 'aria-label': 'Cerrar sesión' }, [icon('logout', 14), ' Salir'])])])])
  const page = el('div', { class: 'page-wrap' }); renderPage(page)
  const footer = el('footer', { class: 'app-footer' }, [el('span', { text: 'Comanda · operaciones simples para tu restaurante' }), el('a', { class: 'text-button', href: '#/acceso' }, [icon('user', 14), ' Acceso de personal'])])
  const main = el('main', { class: 'main-content', id: 'contenido-principal' }, [el('a', { class: 'skip-link', href: '#contenido-principal', text: 'Saltar al contenido' }), topbar, page, footer])
  app.append(sidebar, scrim, main)
  if (state.toast) app.append(el('div', { class: `toast toast-${state.toast.type}`, role: 'status', 'aria-live': 'polite', text: state.toast.message }))
  return app
}

export { currentRoute, navigate }
