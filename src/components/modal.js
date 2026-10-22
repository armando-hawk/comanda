import { el } from '../ui/dom'
import { icon } from '../ui/icons'

export function openModal(title, description, content, wide = false) {
  const dialog = el('dialog', { class: `modal-dialog ${wide ? 'modal-wide' : ''}` })
  const close = () => { if (dialog.open) dialog.close(); dialog.remove() }
  dialog.append(el('div', { class: 'modal-header' }, [el('div', {}, [el('h2', { text: title }), description && el('p', { text: description })]), el('button', { class: 'icon-button', type: 'button', 'aria-label': 'Cerrar ventana', onClick: close }, [icon('close', 20)])]), content)
  dialog.addEventListener('cancel', close)
  dialog.addEventListener('click', (event) => { if (event.target === dialog) close() })
  document.body.append(dialog)
  dialog.showModal()
  return { dialog, close }
}
