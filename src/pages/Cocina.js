import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { sectionHeader, statusBadge, button, formatTime } from '../components/ui'

export default function Cocina(root, store) {
  const orders = store.getState().data.orders.filter((order) => ['en_preparacion', 'listo'].includes(order.status))
  root.append(sectionHeader('Vista operativa', 'Pantalla de cocina', 'Consulta las órdenes confirmadas y actualiza su preparación.', el('div', { class: 'kitchen-status' }, [el('span'), ' Cocina activa'])))
  root.append(el('div', { class: 'kitchen-note' }, [icon('cooking', 19), el('span', {}, [el('strong', { text: 'Las órdenes aparecen aquí después de confirmarlas en caja. ' }), 'El inventario ya fue descontado al confirmar y no cambia con estos estados.'])]))
  const grid = el('div', { class: 'kitchen-grid' }); const next = { en_preparacion: 'listo', listo: 'en_preparacion' }
  orders.forEach((order) => { const items = el('div', { class: 'kitchen-items' }); order.items.forEach((item) => items.append(el('div', { class: 'kitchen-item' }, [el('strong', { text: `${item.quantity}×` }), el('span', { text: item.name })]))); const card = el('article', { class: `kitchen-card kitchen-${order.status}` }, [el('div', { class: 'kitchen-card-head' }, [el('div', {}, [el('span', { class: 'order-number', text: `Orden #${order.number}` }), el('span', { class: 'order-time' }, [icon('clock', 14), ` ${formatTime(order.createdAt)}`])]), statusBadge(order.status)]), items]); if (order.notes) card.append(el('div', { class: 'kitchen-observation' }, [el('strong', { text: 'Nota' }), el('span', { text: order.notes })])); const action = button(order.status === 'en_preparacion' ? 'Marcar como listo' : 'Regresar a preparación', 'primary', order.status === 'en_preparacion' ? 'check' : 'rotate', { onClick: () => store.updateOrderStatus(order.id, next[order.status]) }); action.classList.add('button-full'); card.append(action); grid.append(card) })
  if (!orders.length) grid.append(el('div', { class: 'empty-state wide' }, [icon('cooking', 34), el('strong', { text: 'La cocina está al día' }), el('span', { text: 'No hay órdenes confirmadas pendientes de preparación.' })]))
  root.append(grid)
}
