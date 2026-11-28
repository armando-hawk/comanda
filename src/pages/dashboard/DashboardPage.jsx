import { Link } from 'react-router-dom'
import { useAppContext } from '../../app/AppContext'
import { getLowStockItems, getStockByItem } from '../../utils/inventory'
import { getOperationalAlerts } from '../../utils/alerts'
import { SectionHeader, PanelHeading, StatusBadge, formatCurrency, formatQuantity } from '../../components/ui/Shared'
import Icon from '../../components/ui/Icon'
import { formatTime } from '../../utils/format'

function productSummary(order) {
  const lines = order.items || []
  const visible = lines.slice(0, 3).map((item) => `${item.quantity}× ${item.name}`).join(', ')
  return `${visible}${lines.length > 3 ? ` +${lines.length - 3} productos más` : ''}`
}

export default function DashboardPage() {
  // El resumen combina actividad, stock bajo y alertas sin duplicar reglas del backend.
  const { data, user } = useAppContext()
  const low = getLowStockItems(data.ingredients, data.movements)
  const stock = getStockByItem(data.ingredients, data.movements)
  const alerts = getOperationalAlerts(data, user?.role)
  const pending = data.orders.filter((order) => order.status === 'pendiente').length
  const preparing = data.orders.filter((order) => order.status === 'en_preparacion').length
  const active = data.orders.filter((order) => !['cerrado', 'cancelado'].includes(order.status))
  const stat = (icon, color, label, value, detail, href) => <Link className="stat-card stat-card-link" to={href} aria-label={`${label}: ${value}`}><div className={`stat-icon ${color}`}><Icon name={icon} size={19} /></div><span>{label}</span><strong>{value}</strong><small>{detail}</small></Link>
  return <>
    <SectionHeader eyebrow={new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())} title="Buenos días, equipo" description="Aquí tienes el pulso de tu operación para este turno." action={<Link className="button button-primary" to="/caja"><Icon name="plus" size={17} />Nueva orden</Link>} />
    <h2 className="dashboard-overview-title">Vista rápida</h2>
    <div className="stats-grid">{stat('clipboard', 'stat-indigo', 'Pedidos del día', data.orders.length, 'Ver pedidos', '/caja')}{stat('bell', 'stat-amber', 'Pedidos pendientes', pending, 'Requieren confirmación', '/caja')}{stat('cooking', 'stat-blue', 'En preparación', preparing, 'En pantalla de cocina', '/cocina')}{stat('package', 'stat-red', 'Stock por revisar', low.length, low.length ? 'Revisar hoy' : 'Todo en orden', '/inventario')}</div>
    <div className="dashboard-grid"><section className="panel activity-panel"><PanelHeading title="Actividad reciente" description="Lo último que ocurrió en tu restaurante." action={<Link className="inline-link" to="/caja">Ver pedidos <Icon name="arrow" size={15} /></Link>} /><div className="activity-list">{active.slice(0, 4).map((order) => <div className="activity-row" key={order.id}><div className="activity-dot"><Icon name="clipboard" size={16} /></div><div className="activity-copy"><strong>Orden #{order.number}</strong><span>{order.items.reduce((sum, item) => sum + item.quantity, 0)} productos · {formatTime(order.createdAt)}</span></div><StatusBadge status={order.status} /></div>)}</div>{!active.length && <div className="empty-line">No hay pedidos activos.</div>}</section><section className="panel stock-panel"><PanelHeading title="Stock para revisar" description="Ingredientes cerca del mínimo." action={<Link className="inline-link" to="/inventario">Inventario <Icon name="arrow" size={15} /></Link>} /><div className="stock-list">{low.slice(0, 4).map((item) => <div className="stock-row" key={item.id}><div><strong>{item.name}</strong><span>{item.type}</span></div><div className="stock-value"><strong>{formatQuantity(stock[item.id], item.unit)}</strong><span>mín. {item.minStock}</span></div></div>)}</div>{!low.length && <div className="empty-line">No hay alertas de stock.</div>}</section></div>
    <div className="dashboard-grid dashboard-secondary-grid"><section className="panel recent-orders-panel"><PanelHeading title="Pedidos recientes" description="Número, hora, productos, total y estado." /><div className="recent-order-list">{data.orders.slice(0, 5).map((order) => <Link className="recent-order-row" to="/caja" key={order.id} aria-label={`Orden #${order.number}. ${productSummary(order)}. Total ${formatCurrency(order.total)}. Estado ${order.status}`}><strong>#{order.number}</strong><span className="order-time">{formatTime(order.createdAt)}</span><span className="recent-order-products">{productSummary(order)}</span><strong className="order-total-cell">{formatCurrency(order.total)}</strong><StatusBadge status={order.status} /></Link>)}</div></section><section className="panel alerts-panel"><PanelHeading title="Alertas operativas" description="Lo que requiere atención primero." /><div className="alert-list">{alerts.map((alert, index) => <Link className={`operational-alert alert-${alert.type}`} to={alert.destination} key={`${alert.type}-${alert.lotId || index}`}><Icon name={alert.type === 'pedido' ? 'bell' : alert.type === 'stock' ? 'package' : alert.type === 'vencimiento' || alert.type === 'vencido' ? 'clock' : 'basket'} size={17} /><span>{alert.message}</span><Icon name="arrow" size={14} /></Link>)}</div>{!alerts.length && <div className="empty-line">No hay alertas operativas.</div>}</section></div>
  </>
}
