import { Check, Clock3, CookingPot, RotateCcw } from 'lucide-react'
import { useApp } from '../app/AppContext'
import SectionHeader from '../components/SectionHeader'
import StatusBadge from '../components/StatusBadge'

const nextStatus = { en_preparacion: 'listo', listo: 'cerrado' }

export default function Cocina() {
  const { data, updateOrderStatus } = useApp()
  const orders = data.orders.filter((order) => ['en_preparacion', 'listo'].includes(order.status))
  return <div><SectionHeader eyebrow="Vista operativa" title="Pantalla de cocina" description="Consulta las órdenes confirmadas y actualiza su preparación." action={<div className="kitchen-status"><span /> Cocina activa</div>} /><div className="kitchen-note"><CookingPot size={19} /><span><strong>Las órdenes aparecen aquí después de confirmarlas en caja.</strong> El inventario ya fue descontado al confirmar y no cambia con estos estados.</span></div><div className="kitchen-grid">{orders.map((order) => <article className={`kitchen-card kitchen-${order.status}`} key={order.id}><div className="kitchen-card-head"><div><span className="order-number">Orden #{order.number}</span><span className="order-time"><Clock3 size={14} /> {new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit' }).format(new Date(order.createdAt))}</span></div><StatusBadge status={order.status} /></div><div className="kitchen-items">{order.items.map((item) => <div className="kitchen-item" key={item.productId}><strong>{item.quantity}×</strong><span>{item.name}</span></div>)}</div>{order.notes && <div className="kitchen-observation"><strong>Nota</strong><span>{order.notes}</span></div>}<button className="button button-primary button-full" onClick={() => updateOrderStatus(order.id, nextStatus[order.status])}>{order.status === 'en_preparacion' ? <><Check size={17} /> Marcar como listo</> : <><RotateCcw size={16} /> Regresar a preparación</>}</button></article>)}{!orders.length && <div className="empty-state wide"><CookingPot size={34} /><strong>La cocina está al día</strong><span>No hay órdenes confirmadas pendientes de preparación.</span></div>}</div></div>
}
