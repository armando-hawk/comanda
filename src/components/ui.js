import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { formatCurrency, formatQuantity } from '../utils/format'

export function button(label, variant = 'secondary', iconName = null, attributes = {}) {
  const { class: extraClass = '', ...rest } = attributes
  return el('button', { class: `button button-${variant} ${extraClass}`.trim(), type: 'button', ...rest }, [iconName && icon(iconName, 17), label])
}

export function sectionHeader(eyebrow, title, description, action = null) {
  return el('div', { class: 'section-heading' }, [el('div', {}, [el('span', { class: 'eyebrow', text: eyebrow }), el('h1', { text: title }), el('p', { text: description })]), action])
}

export function panelHeading(title, description, action = null) {
  return el('div', { class: 'panel-heading' }, [el('div', {}, [el('h2', { text: title }), el('p', { text: description })]), action])
}

export function statusBadge(status) {
  const labels = { pendiente: 'Pendiente', en_preparacion: 'En preparación', listo: 'Listo', pagado: 'Pagado', cerrado: 'Cerrado', activo: 'Activo', disponible: 'Disponible', bajo: 'Stock bajo' }
  return el('span', { class: `status status-${status}`, text: labels[status] || status })
}

export function formatTime(value) { return new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit' }).format(new Date(value)) }
export { formatCurrency, formatQuantity }
