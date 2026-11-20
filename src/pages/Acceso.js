import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { button } from '../components/ui'

export default function Acceso(root, store) {
  const form = el('form', { class: 'access-card' })
  const email = el('input', { type: 'email', required: true, placeholder: 'correo@restaurante.mx', 'aria-label': 'Correo electrónico' })
  const password = el('input', { type: 'password', required: true, placeholder: 'Tu contraseña', 'aria-label': 'Contraseña', minLength: 12 })
  const submit = button('Iniciar sesión', 'primary', 'arrow', { class: 'button-full', type: 'submit' }); const error = el('p', { class: 'access-error', role: 'alert' })
  form.append(el('div', { class: 'access-brand' }, [el('div', { class: 'brand-mark' }, [icon('chef', 23)]), el('strong', { text: 'comanda' })]), el('span', { class: 'eyebrow', text: 'Acceso de personal' }), el('h1', { text: 'Entra a tu operación' }), el('p', { class: 'access-copy', text: 'Usa la cuenta creada por la administración. El registro público está deshabilitado.' }), el('label', {}, ['Correo electrónico', email]), el('label', {}, ['Contraseña', password]), error, submit, el('div', { class: 'access-notice' }, [icon('info', 16), el('span', { text: 'Las credenciales se validan en el servidor y nunca se guardan en LocalStorage.' })]))
  form.addEventListener('submit', async (event) => { event.preventDefault(); submit.disabled = true; error.textContent = ''; const result = await store.login({ email: email.value, password: password.value }); if (result) window.location.hash = result.user.role === 'cocina' ? '#/cocina' : result.user.role === 'cajero' ? '#/caja' : '#/'; else submit.disabled = false })
  root.append(el('div', { class: 'access-page' }, [form]))
}
