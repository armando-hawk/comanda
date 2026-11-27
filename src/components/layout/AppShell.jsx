import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAppContext } from '../../app/AppContext'
import { pageTitleForPath } from '../../app/router.jsx'
import Icon from '../ui/Icon'

const links = [
  ['/dashboard', 'Resumen', 'dashboard', ['administrador', 'cajero']],
  ['/caja', 'Caja y pedidos', 'clipboard', ['administrador', 'cajero']],
  ['/cocina', 'Cocina', 'cooking', ['administrador', 'cocina']],
  ['/catalogo', 'Catálogo', 'utensils', ['administrador']],
  ['/inventario', 'Inventario', 'package', ['administrador', 'cajero']],
  ['/recetas', 'Recetas', 'basket', ['administrador', 'cocina']],
  ['/administracion', 'Administración', 'settings', ['administrador']],
]

export default function AppShell({ children }) {
  const { user, data, actions, toast } = useAppContext()
  const location = useLocation(); const navigate = useNavigate(); const [collapsed, setCollapsed] = useState(false); const [mobileOpen, setMobileOpen] = useState(false); const [now, setNow] = useState(() => new Date())
  const role = user?.role || 'cajero'
  const activeCount = data.orders.filter((order) => ['pendiente', 'en_preparacion'].includes(order.status)).length
  const initials = useMemo(() => (user?.name || 'Usuario').split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase(), [user?.name])
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(timer) }, [])

  async function logout() { await actions.logout(); navigate('/login') }
  return <div className="app-shell">
    <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''} ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Icon name="chef" size={22} /></div><div className="brand-copy"><strong>comanda</strong><span>operaciones simples</span></div><button className="sidebar-collapse" aria-label={collapsed ? 'Expandir navegación' : 'Colapsar navegación'} aria-expanded={!collapsed} onClick={() => setCollapsed((value) => !value)}><Icon name="arrow" size={16} /></button><button className="sidebar-close" aria-label="Cerrar menú" onClick={() => setMobileOpen(false)}><Icon name="close" size={18} /></button></div>
      <div className="sidebar-caption">Menú principal</div>
      <nav className="nav-list" aria-label="Navegación principal">{links.filter(([, , , roles]) => roles.includes(role)).map(([path, label, icon]) => <Link key={path} className={`nav-item ${location.pathname === path ? 'nav-item-active' : ''}`} to={path} onClick={() => setMobileOpen(false)}><Icon name={icon} size={19} /><span>{label}</span></Link>)}</nav>
      <div className="sidebar-bottom"><div className="tip-card"><div className="tip-icon"><Icon name="chef" size={17} /></div><strong>Buen turno, equipo</strong><p>Recuerda revisar el stock bajo antes de abrir.</p></div><div className="version">Comanda · React</div></div>
    </aside>
    {mobileOpen && <button className="sidebar-scrim-visible" aria-label="Cerrar menú" onClick={() => setMobileOpen(false)} />}
    <main className="main-content" id="contenido-principal"><a className="skip-link" href="#contenido-principal">Saltar al contenido</a><header className="topbar"><button className="mobile-menu" aria-label="Abrir menú" onClick={() => setMobileOpen(true)}><Icon name="dashboard" size={22} /></button><div className="breadcrumb"><span>Comanda</span><span>/</span><strong>{pageTitleForPath(location.pathname)}</strong></div><div className="topbar-actions"><time className="nav-clock" dateTime={now.toISOString()} aria-label="Hora local">{new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now)}</time><button className="icon-button notification" aria-label={`Pedidos activos: ${activeCount}`}><Icon name="bell" size={19} />{activeCount > 0 && <span>{activeCount}</span>}</button><div className="user-chip"><div className="avatar">{initials}</div><div className="user-details"><strong>{user?.name || 'Usuario'}</strong><span>{role}</span></div><button className="text-button" onClick={logout} aria-label="Cerrar sesión"><Icon name="close" size={14} /> Salir</button></div></div></header><div className="page-wrap">{children}</div><footer className="app-footer"><span>Comanda · operaciones simples para tu restaurante</span><Link className="text-button" to="/login"><Icon name="user" size={14} /> Acceso de personal</Link></footer></main>{toast && <div key={toast.id} className={`toast toast-${toast.type}`} role="status" aria-live="polite" aria-atomic="true">{toast.message}</div>}
  </div>
}
