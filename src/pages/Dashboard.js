import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { sectionHeader, panelHeading, statusBadge } from '../components/ui'
import { getLowStockItems, getStockByItem } from '../utils/inventory'

export default function Dashboard(root, store) {
  const { data } = store.getState(); const low = getLowStockItems(data.ingredients, data.movements); const stock = getStockByItem(data.ingredients, data.movements)
  const active = data.orders.filter((order) => order.status !== 'cerrado'); const pending = data.orders.filter((order) => order.status === 'pendiente').length; const preparing = data.orders.filter((order) => order.status === 'en_preparacion').length
  const newOrder = el('a', { class: 'button button-primary', href: '#/caja' }, [icon('plus', 18), ' Nueva orden'])
  root.append(sectionHeader('Jueves, 22 de octubre de 2026', 'Buenos días, Mariana', 'Aquí tienes el pulso de tu operación para este turno.', newOrder))
  const stat = (iconName, color, label, value, detail) => el('div', { class: 'stat-card' }, [el('div', { class: `stat-icon ${color}` }, [icon(iconName, 19)]), el('span', { text: label }), el('strong', { text: value }), el('small', { text: detail })])
  root.append(el('div', { class: 'stats-grid' }, [stat('clipboard', 'stat-indigo', 'Pedidos del día', data.orders.length, '+2 esta semana'), stat('bell', 'stat-amber', 'Pedidos pendientes', pending, 'Requieren confirmación'), stat('cooking', 'stat-blue', 'En preparación', preparing, 'En pantalla de cocina'), stat('package', 'stat-red', 'Stock bajo', low.length, low.length ? 'Revisar hoy' : 'Todo en orden')]))
  const activity = el('section', { class: 'panel activity-panel' }, [panelHeading('Actividad reciente', 'Lo último que ocurrió en tu restaurante.', el('a', { class: 'inline-link', href: '#/caja' }, ['Ver pedidos ', icon('arrow', 15)]))])
  const activityList = el('div', { class: 'activity-list' }); active.slice(0, 4).forEach((order) => activityList.append(el('div', { class: 'activity-row' }, [el('div', { class: 'activity-dot' }, [icon('clipboard', 16)]), el('div', { class: 'activity-copy' }, [el('strong', { text: `Orden #${order.number}` }), el('span', { text: `${order.items.reduce((sum, item) => sum + item.quantity, 0)} productos · ${new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit' }).format(new Date(order.createdAt))}` })]), statusBadge(order.status)])))
  activity.append(active.length ? activityList : el('div', { class: 'empty-line', text: 'No hay pedidos activos.' }))
  const stockPanel = el('section', { class: 'panel stock-panel' }, [panelHeading('Stock para revisar', 'Ingredientes cerca del mínimo.', el('a', { class: 'inline-link', href: '#/inventario' }, ['Inventario ', icon('arrow', 15)]))]); const stockList = el('div', { class: 'stock-list' }); low.slice(0, 4).forEach((item) => stockList.append(el('div', { class: 'stock-row' }, [el('div', {}, [el('strong', { text: item.name }), el('span', { text: item.type })]), el('div', { class: 'stock-value' }, [el('strong', { text: `${stock[item.id]} ${item.unit}` }), el('span', { text: `mín. ${item.minStock}` })])])))
  stockPanel.append(low.length ? stockList : el('div', { class: 'empty-line', text: 'No hay alertas de stock.' }))
  root.append(el('div', { class: 'dashboard-grid' }, [activity, stockPanel]))
  const quick = [['clipboard', 'Tomar un pedido', 'Crear y confirmar una nueva orden', '/caja'], ['utensils', 'Editar catálogo', 'Precios, disponibilidad y productos', '/catalogo'], ['package', 'Registrar movimiento', 'Entrada o salida de inventario', '/inventario'], ['basket', 'Revisar recetas', 'Ingredientes y consumo por producto', '/recetas']]
  root.append(el('section', { class: 'quick-section' }, [panelHeading('Accesos rápidos', 'Las tareas más frecuentes están a un clic.'), el('div', { class: 'quick-grid' }, quick.map(([iconName, title, description, href]) => el('a', { class: 'quick-link', href: `#${href}` }, [el('div', { class: 'quick-icon' }, [icon(iconName, 19)]), el('div', {}, [el('strong', { text: title }), el('span', { text: description })]), icon('arrow', 16)])))]))
  root.append(el('div', { class: 'demo-note' }, [el('strong', { text: 'Sobre esta demostración' }), el('span', { text: 'Confirmar una orden descuenta el consumo de inventario una sola vez. Los cambios de estado no vuelven a descontar existencias.' })]))
}
