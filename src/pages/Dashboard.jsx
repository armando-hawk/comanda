import { ArrowRight, ClipboardList, CookingPot, Package, Plus, ShoppingBasket, UtensilsCrossed } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useApp } from '../app/AppContext'
import SectionHeader from '../components/SectionHeader'
import StatusBadge from '../components/StatusBadge'
import { getLowStockItems, getStockByItem } from '../utils/inventory'

function formatTime(value) { return new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit' }).format(new Date(value)) }

export default function Dashboard() {
  const { data } = useApp()
  const stock = getStockByItem(data.ingredients, data.movements)
  const lowStock = getLowStockItems(data.ingredients, data.movements)
  const activeOrders = data.orders.filter((order) => order.status !== 'cerrado')
  const pending = data.orders.filter((order) => order.status === 'pendiente').length
  const preparing = data.orders.filter((order) => order.status === 'en_preparacion').length
  return <div>
    <SectionHeader eyebrow="Jueves, 22 de octubre de 2026" title="Buenos días, Mariana" description="Aquí tienes el pulso de tu operación para este turno." action={<Link className="button button-primary" to="/caja"><Plus size={18} /> Nueva orden</Link>} />
    <div className="stats-grid">
      <div className="stat-card"><div className="stat-icon stat-indigo"><ClipboardList size={19} /></div><span>Pedidos del día</span><strong>{data.orders.length}</strong><small className="positive">+2 esta semana</small></div>
      <div className="stat-card"><div className="stat-icon stat-amber"><BellDot /></div><span>Pedidos pendientes</span><strong>{pending}</strong><small>Requieren confirmación</small></div>
      <div className="stat-card"><div className="stat-icon stat-blue"><CookingPot size={19} /></div><span>En preparación</span><strong>{preparing}</strong><small>En pantalla de cocina</small></div>
      <div className="stat-card"><div className="stat-icon stat-red"><Package size={19} /></div><span>Stock bajo</span><strong>{lowStock.length}</strong><small className={lowStock.length ? 'negative' : 'positive'}>{lowStock.length ? 'Revisar hoy' : 'Todo en orden'}</small></div>
    </div>
    <div className="dashboard-grid">
      <section className="panel activity-panel"><div className="panel-heading"><div><h2>Actividad reciente</h2><p>Lo último que ocurrió en tu restaurante.</p></div><Link className="inline-link" to="/caja">Ver pedidos <ArrowRight size={15} /></Link></div>{activeOrders.length ? <div className="activity-list">{activeOrders.slice(0, 4).map((order) => <div className="activity-row" key={order.id}><div className="activity-dot"><ClipboardList size={16} /></div><div className="activity-copy"><strong>Orden #{order.number}</strong><span>{order.items.reduce((sum, item) => sum + item.quantity, 0)} productos · {formatTime(order.createdAt)}</span></div><StatusBadge status={order.status} /></div>)}</div> : <EmptyLine text="No hay pedidos activos." />}</section>
      <section className="panel stock-panel"><div className="panel-heading"><div><h2>Stock para revisar</h2><p>Ingredientes cerca del mínimo.</p></div><Link className="inline-link" to="/inventario">Inventario <ArrowRight size={15} /></Link></div>{lowStock.length ? <div className="stock-list">{lowStock.slice(0, 4).map((item) => <div className="stock-row" key={item.id}><div><strong>{item.name}</strong><span>{item.type}</span></div><div className="stock-value"><strong>{item.currentStock} {item.unit}</strong><span>mín. {item.minStock}</span></div></div>)}</div> : <EmptyLine text="No hay alertas de stock." />}</section>
    </div>
    <section className="quick-section"><div className="panel-heading"><div><h2>Accesos rápidos</h2><p>Las tareas más frecuentes están a un clic.</p></div></div><div className="quick-grid"><QuickLink to="/caja" icon={ClipboardList} title="Tomar un pedido" text="Crear y confirmar una nueva orden" /><QuickLink to="/catalogo" icon={UtensilsCrossed} title="Editar catálogo" text="Precios, disponibilidad y productos" /><QuickLink to="/inventario" icon={Package} title="Registrar movimiento" text="Entrada o salida de inventario" /><QuickLink to="/recetas" icon={ShoppingBasket} title="Revisar recetas" text="Ingredientes y consumo por producto" /></div></section>
    <div className="demo-note"><strong>Sobre esta demostración</strong><span>Confirmar una orden descuenta el consumo de inventario una sola vez. Los cambios de estado no vuelven a descontar existencias.</span></div>
  </div>
}

function QuickLink({ to, icon: Icon, title, text }) { return <Link to={to} className="quick-link"><div className="quick-icon"><Icon size={19} /></div><div><strong>{title}</strong><span>{text}</span></div><ArrowRight size={16} /></Link> }
function EmptyLine({ text }) { return <div className="empty-line">{text}</div> }
function BellDot() { return <span className="bell-dot"><span /></span> }
