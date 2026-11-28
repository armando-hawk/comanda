import { Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider, useAppContext } from './AppContext'
import { routeForRole } from './router'
import AppShell from '../components/layout/AppShell'
import LoginPage from '../pages/auth/LoginPage'
import DashboardPage from '../pages/dashboard/DashboardPage'
import CashierPage from '../pages/cashier/CashierPage'
import KitchenPage from '../pages/kitchen/KitchenPage'
import CatalogPage from '../pages/catalog/CatalogPage'
import InventoryPage from '../pages/inventory/InventoryPage'
import RecipesPage from '../pages/recipes/RecipesPage'
import AdministrationPage from '../pages/administration/AdministrationPage'

function ProtectedRoute({ roles, children }) {
  // La protección visual acompaña a la autorización del servidor y redirige según el rol.
  const { status, user } = useAppContext()
  if (status === 'loading') return <main className="access-page"><p>Cargando operación…</p></main>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={routeForRole(user.role)} replace />
  return children
}

function ProtectedPage({ roles, children }) {
  return <ProtectedRoute roles={roles}><AppShell>{children}</AppShell></ProtectedRoute>
}

function RoleHome() {
  const { status, user } = useAppContext()
  if (status === 'loading') return <main className="access-page"><p>Cargando operación…</p></main>
  return <Navigate to={user ? routeForRole(user.role) : '/login'} replace />
}

export default function App({ apiClient }) {
  // Las rutas concentran la navegación por módulo sin duplicar el contenedor de la aplicación.
  return <AppProvider apiClient={apiClient}><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/acceso" element={<Navigate to="/login" replace />} />
    <Route path="/" element={<RoleHome />} />
    <Route path="/dashboard" element={<ProtectedPage roles={['administrador', 'cajero']}><DashboardPage /></ProtectedPage>} />
    <Route path="/caja" element={<ProtectedPage roles={['administrador', 'cajero']}><CashierPage /></ProtectedPage>} />
    <Route path="/cocina" element={<ProtectedPage roles={['administrador', 'cocina']}><KitchenPage /></ProtectedPage>} />
    <Route path="/catalogo" element={<ProtectedPage roles={['administrador']}><CatalogPage /></ProtectedPage>} />
    <Route path="/inventario" element={<ProtectedPage roles={['administrador', 'cajero']}><InventoryPage /></ProtectedPage>} />
    <Route path="/recetas" element={<ProtectedPage roles={['administrador', 'cocina']}><RecipesPage /></ProtectedPage>} />
    <Route path="/administracion" element={<ProtectedPage roles={['administrador']}><AdministrationPage /></ProtectedPage>} />
    <Route path="*" element={<RoleHome />} />
  </Routes></AppProvider>
}
