import Icon from './Icon'
import { formatCurrency, formatInventoryQuantity, formatQuantity } from '../../utils/format'
export { default as QuantityInput } from './QuantityInput'

export function Button({ children, variant = 'secondary', icon, className = '', ...props }) {
  return <button className={`button button-${variant} ${className}`.trim()} type="button" {...props}>{icon && <Icon name={icon} size={17} />}{children}</button>
}

export function SectionHeader({ eyebrow, title, description, action }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</div>
}

export function PanelHeading({ title, description, action }) {
  return <div className="panel-heading"><div><h2>{title}</h2><p>{description}</p></div>{action}</div>
}

const statusLabels = { pendiente: 'Pendiente', en_preparacion: 'En preparación', listo: 'Listo', pagado: 'Pagado', cerrado: 'Cerrado', cancelado: 'Cancelado', activo: 'Activo', autorizado: 'Autorizado', disponible: 'Disponible', bajo: 'Stock bajo', aprobada: 'Aprobada', rechazada: 'Rechazada' }
export function StatusBadge({ status }) { return <span className={`status status-${status}`}>{statusLabels[status] || status}</span> }
export { formatCurrency, formatInventoryQuantity, formatQuantity }

export function EmptyState({ icon = 'search', title, children }) {
  return <div className="empty-state compact"><Icon name={icon} size={25} /><strong>{title}</strong>{children && <span>{children}</span>}</div>
}
