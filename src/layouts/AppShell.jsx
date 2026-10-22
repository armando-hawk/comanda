import { Bell, ChevronDown, Menu, RotateCcw } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useApp } from '../app/AppContext'
import Sidebar from './Sidebar'

export default function AppShell({ title, children, mobileOpen, setMobileOpen }) {
  const { role, setRole, restoreDemo, data } = useApp()
  const location = useLocation()
  const pending = data.orders.filter((order) => ['pendiente', 'en_preparacion'].includes(order.status)).length
  return <div className="app-shell">
    <Sidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />
    <a className="skip-link" href="#contenido-principal">Saltar al contenido</a>
    <main className="main-content" id="contenido-principal">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Abrir menú"><Menu size={22} /></button>
        <div className="breadcrumb"><span>Comanda</span><span>/</span><strong>{title}</strong></div>
        <div className="topbar-actions"><div className="demo-select"><span className="demo-label">Vista demo</span><select value={role} onChange={(event) => setRole(event.target.value)} aria-label="Cambiar vista de demostración"><option>Administrador</option><option>Cajero</option><option>Cocina</option></select><ChevronDown size={15} /></div><button className="icon-button notification" aria-label={`Notificaciones: ${pending} pedidos activos`}><Bell size={19} />{pending > 0 && <span>{pending}</span>}</button><div className="user-chip"><div className="avatar">ML</div><div className="user-details"><strong>Mariana López</strong><span>{role}</span></div></div></div>
      </header>
      <div className="page-wrap">{children}</div>
      <footer className="app-footer"><span>Los datos se guardan sólo en este navegador para la demostración.</span>{location.pathname === '/administracion' ? <button className="text-button" onClick={() => window.confirm('¿Restaurar los datos iniciales de la demostración?') && restoreDemo()}><RotateCcw size={14} /> Restaurar demo</button> : <span>Comanda · Fase 1</span>}</footer>
    </main>
  </div>
}
