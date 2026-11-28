import { useAppContext } from '../../app/AppContext'
import { Button, SectionHeader, StatusBadge } from '../../components/ui/Shared'
import Icon from '../../components/ui/Icon'

function formatOrderTime(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit' }).format(date) : 'Hora no disponible'
}

export default function KitchenPage() {
  // Cocina actualiza estados visibles en tiempo real y deja que la API valide la transición.
  const { data, actions } = useAppContext()
  const queue = data.kitchen || { active: [], pending: [], completed: [] }
  const orders = [...queue.active, ...queue.pending.filter((order) => order.consumption_applied || order.consumptionApplied)]
  return <><SectionHeader eyebrow="Vista operativa" title="Pantalla de cocina" description="Consulta la cola FIFO y actualiza su preparación." action={<div className="kitchen-status"><span />{queue.active.length}/{data.settings.kitchenCapacity} en preparación</div>} /><div className="kitchen-note"><Icon name="cooking" size={19} /><span><strong>Las órdenes aparecen aquí después de confirmarlas en caja. </strong>El inventario ya fue descontado al confirmar.</span></div><div className="kitchen-grid">{orders.map((order) => { const active = order.status === 'en_preparacion'; return <article className={`kitchen-card kitchen-${order.status}`} key={order.id}><div className="kitchen-card-head"><div><span className="order-number">Orden #{order.number}</span><span className="order-time"><Icon name="clock" size={14} /> {formatOrderTime(order.createdAt ?? order.created_at)}</span></div><StatusBadge status={order.status} /></div><div className="kitchen-items">{(order.items || []).map((item) => <div className="kitchen-item" key={`${order.id}-${item.productId || item.name}`}><strong>{item.quantity}×</strong><span>{item.name}</span></div>)}</div>{order.notes && <div className="kitchen-observation"><strong>Nota</strong><span>{order.notes}</span></div>}<Button variant="primary" className="button-full" icon={active ? 'check' : 'play'} onClick={() => active ? actions.updateOrderStatus(order.id, 'listo') : actions.startKitchenOrder(order.id)}>{active ? 'Marcar como listo' : 'Tomar de la cola'}</Button></article>})}{!orders.length && <div className="empty-state wide"><Icon name="cooking" size={34} /><strong>La cocina está al día</strong><span>No hay órdenes confirmadas pendientes de preparación.</span></div>}</div></>
}
