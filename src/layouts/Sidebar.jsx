import { ChefHat, ClipboardList, CookingPot, LayoutDashboard, Package, PanelLeftClose, Settings2, ShoppingBasket, UtensilsCrossed } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useApp } from '../app/AppContext'

const allLinks = [
  { to: '/', label: 'Resumen', icon: LayoutDashboard, roles: ['Administrador', 'Cajero', 'Cocina'] },
  { to: '/caja', label: 'Caja y pedidos', icon: ClipboardList, roles: ['Administrador', 'Cajero'] },
  { to: '/cocina', label: 'Cocina', icon: CookingPot, roles: ['Administrador', 'Cajero', 'Cocina'] },
  { to: '/catalogo', label: 'Catálogo', icon: UtensilsCrossed, roles: ['Administrador'] },
  { to: '/inventario', label: 'Inventario', icon: Package, roles: ['Administrador'] },
  { to: '/recetas', label: 'Recetas', icon: ShoppingBasket, roles: ['Administrador'] },
  { to: '/administracion', label: 'Administración', icon: Settings2, roles: ['Administrador'] },
]

export default function Sidebar({ open, onClose }) {
  const { role } = useApp()
  const links = allLinks.filter((link) => link.roles.includes(role))
  return <>
    {open && <button className="sidebar-scrim" aria-label="Cerrar menú" onClick={onClose} />}
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><ChefHat size={22} /></div><div><strong>comanda</strong><span>operaciones simples</span></div><button className="sidebar-close" onClick={onClose} aria-label="Cerrar menú"><PanelLeftClose size={18} /></button></div>
      <div className="sidebar-caption">Menú principal</div>
      <nav className="nav-list" aria-label="Navegación principal">
        {links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'nav-item nav-item-active' : 'nav-item'}><Icon size={19} /> <span>{label}</span></NavLink>)}
      </nav>
      <div className="sidebar-bottom"><div className="tip-card"><div className="tip-icon"><ChefHat size={17} /></div><strong>Buen turno, equipo</strong><p>Recuerda revisar el stock bajo antes de abrir.</p></div><div className="version">Demo académica · Fase 1</div></div>
    </aside>
  </>
}
