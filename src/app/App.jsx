import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useApp } from './AppContext'
import AppShell from '../layouts/AppShell'
import Dashboard from '../pages/Dashboard'
import CajaPedidos from '../pages/CajaPedidos'
import Cocina from '../pages/Cocina'
import Catalogo from '../pages/Catalogo'
import Inventario from '../pages/Inventario'
import Recetas from '../pages/Recetas'
import Administracion from '../pages/Administracion'

const pageTitles = {
  '/': 'Resumen operativo',
  '/caja': 'Caja y pedidos',
  '/cocina': 'Pantalla de cocina',
  '/catalogo': 'Catálogo',
  '/inventario': 'Inventario y almacén',
  '/recetas': 'Recetas y consumo',
  '/administracion': 'Administración mínima',
}

function RoutedPage() {
  const { toast, clearToast } = useApp()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => setMobileOpen(false), [location.pathname])
  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(clearToast, 4200)
    return () => window.clearTimeout(timer)
  }, [toast, clearToast])

  return (
    <AppShell
      title={pageTitles[location.pathname] || 'Comanda'}
      mobileOpen={mobileOpen}
      setMobileOpen={setMobileOpen}
    >
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/caja" element={<CajaPedidos />} />
        <Route path="/cocina" element={<Cocina />} />
        <Route path="/catalogo" element={<Catalogo />} />
        <Route path="/inventario" element={<Inventario />} />
        <Route path="/recetas" element={<Recetas />} />
        <Route path="/administracion" element={<Administracion />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {toast && <div className={`toast toast-${toast.type}`} role="status" aria-live="polite">{toast.message}</div>}
    </AppShell>
  )
}

export default RoutedPage
