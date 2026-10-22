import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { sectionHeader, panelHeading, statusBadge, button } from '../components/ui'

export default function Administracion(root, store) {
  const { data } = store.getState(); const restore = () => window.confirm('¿Restaurar los datos iniciales de la demostración?') && store.restoreDemo()
  root.append(sectionHeader('Configuración básica', 'Administración', 'Usuarios de demostración y herramientas para revisar el prototipo.', button('Restaurar datos demo', 'secondary', 'rotate', { onClick: restore })))
  const users = el('section', { class: 'panel admin-panel' }, [panelHeading('Usuarios de demostración', 'Perfiles conceptuales, sin autenticación real.', el('span', { class: 'count-pill', text: `${data.users.length} usuarios` }))]); const list = el('div', { class: 'users-list' }); data.users.forEach((user) => list.append(el('div', { class: 'user-row' }, [el('div', { class: 'avatar avatar-large' }, [icon('user', 18)]), el('div', { class: 'user-info' }, [el('strong', { text: user.name }), el('span', { text: user.email })]), el('span', { class: 'profile-pill', text: user.profile }), statusBadge('activo')])))
  users.append(list)
  const info = el('section', { class: 'panel info-panel' }, [el('div', { class: 'info-icon' }, [icon('package', 20)]), el('h2', { text: 'Persistencia temporal' }), el('p', { text: 'Los cambios se guardan en localStorage de este navegador para que puedas recorrer el flujo sin perder la demostración.' }), el('div', { class: 'info-list' }, ['No es una base de datos segura.', 'No sincroniza entre usuarios o dispositivos.', 'La opción de restaurar vuelve al estado inicial.'].map((item) => el('div', {}, [icon('check', 16), el('span', { text: item })]))), button('Volver al estado inicial', 'secondary', 'rotate', { class: 'button-full', onClick: restore })])
  root.append(el('div', { class: 'admin-grid' }, [users, info]), el('section', { class: 'demo-scope' }, [el('strong', { text: 'Alcance de esta fase' }), el('span', { text: 'La selección de vista en la cabecera es sólo demostrativa: no protege rutas ni implementa permisos reales.' })]))
}
