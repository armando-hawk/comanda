import { useEffect, useRef } from 'react'
import Icon from './Icon'

export default function Modal({ open, title, description, onClose, children, wide = false }) {
  const heading = useRef(null)
  useEffect(() => { if (open) heading.current?.focus() }, [open])
  if (!open) return null
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose() }}><section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div><h2 id="modal-title" ref={heading} tabIndex="-1">{title}</h2>{description && <p>{description}</p>}</div><button className="icon-button" type="button" aria-label="Cerrar ventana" onClick={onClose}><Icon name="close" size={20} /></button></div>{children}</section></div>
}
