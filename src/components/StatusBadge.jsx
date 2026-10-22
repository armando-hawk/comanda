const labels = {
  pendiente: 'Pendiente',
  en_preparacion: 'En preparación',
  listo: 'Listo',
  pagado: 'Pagado',
  cerrado: 'Cerrado',
  activo: 'Activo',
  disponible: 'Disponible',
  bajo: 'Stock bajo',
}

export default function StatusBadge({ status }) {
  return <span className={`status status-${status}`}>{labels[status] || status}</span>
}
