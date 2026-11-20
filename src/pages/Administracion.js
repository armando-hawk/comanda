import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { sectionHeader, panelHeading, button, statusBadge } from '../components/ui'

const roleLabels = { administrador: 'Administrador', cajero: 'Cajero', cocina: 'Cocina' }

export default function Administracion(root, store) {
  const { data } = store.getState()
  const field = (label, control) => el('label', {}, [label, control])
  const usersForm = el('form', { class: 'form-grid' })
  const name = el('input', { required: true, placeholder: 'Nombre completo' })
  const email = el('input', { required: true, type: 'email', placeholder: 'correo@restaurante.mx' })
  const password = el('input', { required: true, type: 'password', minLength: 12, placeholder: 'Mínimo 12 caracteres' })
  const role = el('select', {}, Object.entries(roleLabels).map(([value, label]) => el('option', { value, text: label })))
  usersForm.append(field('Nombre', name), field('Correo', email), field('Contraseña temporal', password), field('Rol', role), el('div', { class: 'modal-actions' }, [button('Crear usuario', 'primary', 'plus', { type: 'submit' })]))
  usersForm.addEventListener('submit', async (event) => { event.preventDefault(); const result = await store.createUser({ name: name.value.trim(), email: email.value.trim(), password: password.value, role: role.value }); if (result) usersForm.reset() })

  const settingsForm = el('form', { class: 'form-grid' })
  const payment = el('select', {}, [el('option', { value: 'after_preparation', text: 'Cobrar después de preparar' }), el('option', { value: 'before_preparation', text: 'Cobrar antes de preparar' })]); payment.value = data.settings.paymentPolicy
  const capacity = el('input', { type: 'number', min: 1, step: 1, required: true, value: data.settings.kitchenCapacity })
  const banner = el('select', {}, [el('option', { value: 'turno', text: 'Ritmo del turno' }), el('option', { value: 'servicio', text: 'Servicio activo' })]); banner.value = data.settings.banner
  settingsForm.append(field('Política de pago', payment), field('Capacidad simultánea de cocina', capacity), field('Mensaje del tablero', banner), el('div', { class: 'modal-actions' }, [button('Guardar configuración', 'primary', 'check', { type: 'submit' })]))
  settingsForm.addEventListener('submit', (event) => { event.preventDefault(); store.updateSettings({ paymentPolicy: payment.value, kitchenCapacity: Number(capacity.value), banner: banner.value }) })

  const cashiers = data.users.filter((user) => user.role === 'cajero' && user.active)
  const shiftForm = el('form', { class: 'form-grid' }); const cashier = el('select', {}, cashiers.map((user) => el('option', { value: user.id, text: user.name }))); const startsAt = el('input', { type: 'datetime-local', required: true }); startsAt.value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16); shiftForm.append(field('Cajero', cashier), field('Inicio autorizado', startsAt), el('div', { class: 'modal-actions' }, [button('Autorizar turno', 'primary', 'play', { type: 'submit' })])); shiftForm.addEventListener('submit', (event) => { event.preventDefault(); store.createShift({ cashierId: cashier.value, startsAt: new Date(startsAt.value).toISOString() }) })

  const shifts = el('div', { class: 'admin-data-list' }); data.shift?.forEach((shift) => { const action = shift.status === 'autorizado' ? button('Activar', 'primary', 'play', { class: 'mini-action', onClick: () => store.activateShift(shift.id) }) : shift.status === 'activo' ? button('Cerrar', 'secondary', 'check', { class: 'mini-action', onClick: () => store.closeShift(shift.id) }) : el('span', { class: 'muted-action', text: 'Finalizado' }); shifts.append(el('div', { class: 'admin-data-row' }, [el('div', {}, [el('strong', { text: shift.cashierName }), el('span', { text: new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(shift.startsAt)) })]), statusBadge(shift.status), action])) })
  const requests = el('div', { class: 'admin-data-list' }); data.replenishments.forEach((request) => { const action = request.status === 'pendiente' ? el('div', { class: 'row-actions' }, [button('Aprobar', 'primary', 'check', { class: 'mini-action', onClick: () => store.reviewReplenishment(request.id, 'aprobada') }), button('Rechazar', 'secondary', 'close', { class: 'mini-action', onClick: () => store.reviewReplenishment(request.id, 'rechazada') })]) : statusBadge(request.status); requests.append(el('div', { class: 'admin-data-row' }, [el('div', {}, [el('strong', { text: request.item_name || request.itemId }), el('span', { text: `${request.quantity} · ${request.reason || 'Sin motivo'}` })]), action])) })

  root.append(sectionHeader('Control de la operación', 'Administración', 'Gestiona accesos, turnos, políticas de cobro y solicitudes de reposición.'), el('div', { class: 'admin-grid' }, [el('section', { class: 'panel admin-form-panel' }, [panelHeading('Usuarios y permisos', 'Las cuentas se crean desde aquí; no hay selector de rol en el acceso.'), usersForm]), el('section', { class: 'panel admin-form-panel' }, [panelHeading('Políticas del restaurante', 'Estas reglas se aplican al crear y enviar pedidos.'), settingsForm])]), el('div', { class: 'admin-grid' }, [el('section', { class: 'panel admin-form-panel' }, [panelHeading('Turnos autorizados', 'Un cajero sólo puede vender con un turno activo.'), cashiers.length ? shiftForm : el('div', { class: 'empty-line', text: 'Crea un cajero antes de autorizar turnos.' }), shifts.children.length ? shifts : el('div', { class: 'empty-line', text: 'No hay turnos registrados.' })]), el('section', { class: 'panel admin-form-panel' }, [panelHeading('Solicitudes de reposición', 'Revisa las solicitudes enviadas desde inventario.'), requests.children.length ? requests : el('div', { class: 'empty-line', text: 'No hay solicitudes pendientes.' })])]), el('div', { class: 'scope-note' }, [icon('info', 16), el('span', { text: 'Las reglas de autorización y los cambios de inventario se validan en el servidor SQLite; esta pantalla sólo presenta acciones permitidas para tu rol.' })]))
}
