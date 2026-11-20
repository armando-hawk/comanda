import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { sectionHeader, statusBadge, button, formatTime } from '../components/ui'

export default function Cocina(root, store) {
  const { data } = store.getState(); const queue = data.kitchen || { active: [], pending: [], completed: [] }; const orders = [...queue.active, ...queue.pending.filter((order) => order.consumption_applied || order.consumptionApplied)]
  root.append(sectionHeader('Vista operativa', 'Pantalla de cocina', 'Consulta la cola FIFO y actualiza su preparación.', el('div', { class: 'kitchen-status' }, [el('span'), ` ${queue.active.length}/${data.settings.kitchenCapacity} en preparación`])))
  root.append(el('div', { class: 'kitchen-note' }, [icon('cooking', 19), el('span', {}, [el('strong', { text: 'Las órdenes aparecen aquí después de confirmarlas en caja. ' }), 'El inventario ya fue descontado al confirmar y no cambia con estos estados.'])]))
  const grid = el('div', { class: 'kitchen-grid' }); const next = { en_preparacion: 'listo', listo: 'en_preparacion' }
  orders.forEach((order) => { const items = el('div', { class: 'kitchen-items' }); (order.items || []).forEach((item) => items.append(el('div', { class: 'kitchen-item' }, [el('strong', { text: `${item.quantity}×` }), el('span', { text: item.name })]))); const card = el('article', { class: `kitchen-card kitchen-${order.status}` }, [el('div', { class: 'kitchen-card-head' }, [el('div', {}, [el('span', { class: 'order-number', text: `Orden #${order.number}` }), el('span', { class: 'order-time' }, [icon('clock', 14), ` ${formatTime(order.createdAt)}`])]), statusBadge(order.status)]), items]); if (order.notes) card.append(el('div', { class: 'kitchen-observation' }, [el('strong', { text: 'Nota' }), el('span', { text: order.notes })])); const isActive = order.status === 'en_preparacion'; const action = button(isActive ? 'Marcar como listo' : 'Tomar de la cola', 'primary', isActive ? 'check' : 'play', { onClick: () => isActive ? store.updateOrderStatus(order.id, next[order.status]) : store.startKitchenOrder(order.id) }); action.classList.add('button-full'); card.append(action); grid.append(card) })
  if (!orders.length) grid.append(el('div', { class: 'empty-state wide' }, [icon('cooking', 34), el('strong', { text: 'La cocina está al día' }), el('span', { text: 'No hay órdenes confirmadas pendientes de preparación.' })]))
  root.append(grid)
}
