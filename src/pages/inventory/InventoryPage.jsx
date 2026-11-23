import { useMemo, useState } from 'react'
import { useAppContext } from '../../app/AppContext'
import { getInventoryStatus, getLowStockItems, getStockByItem } from '../../utils/inventory'
import { Button, PanelHeading, SectionHeader, formatQuantity } from '../../components/ui/Shared'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'

export default function InventoryPage() {
  const { user, data, actions } = useAppContext()
  const isCashier = user?.role === 'cajero'
  const [query, setQuery] = useState('')
  const [type, setType] = useState('Todos')
  const [modal, setModal] = useState(null)
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [selectedId, setSelectedId] = useState(data.ingredients[0]?.id || '')
  const [movementType, setMovementType] = useState('entrada')
  const stock = getStockByItem(data.ingredients, data.movements)
  const low = getLowStockItems(data.ingredients, data.movements)
  const items = useMemo(() => data.ingredients.filter((item) => (type === 'Todos' || item.type === type) && item.name.toLowerCase().includes(query.toLowerCase())), [data.ingredients, query, type])
  const selected = data.ingredients.find((item) => item.id === selectedId) || data.ingredients[0]

  function openMovement(item, kind) { setSelectedId(item.id); setMovementType(kind); setQuantity(''); setReason(''); setModal('movement') }
  function openRequest(item) { if (!item) return; setSelectedId(item.id); setQuantity(''); setReason(''); setModal('request') }
  async function submit(event) {
    event.preventDefault()
    if (!selected) return
    const result = modal === 'request'
      ? await actions.createReplenishment({ itemId: selected.id, quantity: Number(quantity), reason: reason.trim() })
      : await actions.addMovement({ itemId: selected.id, type: movementType, quantity: Number(quantity), unit: selected.unit, reason: reason.trim() || (movementType === 'entrada' ? 'Entrada manual' : 'Salida manual') })
    if (result) setModal(null)
  }

  return <>
    <SectionHeader eyebrow="Control de existencias" title="Inventario y almacén" description={isCashier ? 'Consulta existencias y solicita reposición al administrador.' : 'Registra entradas, salidas y revisa qué necesita atención.'} action={isCashier ? <Button variant="primary" icon="plus" onClick={() => openRequest(selected)}>Solicitar reposición</Button> : null} />
    <div className="inventory-summary">{[['package', 'Artículos controlados', data.ingredients.length, 'purple'], ['bell', 'Necesitan revisión', low.length, 'red'], ['arrow', 'Movimientos este turno', data.movements.length, 'green']].map(([name, label, value, color]) => <div className="summary-card" key={label}><div className={`summary-card-icon ${color}`}><Icon name={name} size={19} /></div><div><span>{label}</span><strong>{value}</strong></div></div>)}</div>
    <div className="toolbar-row"><div className="search-field search-wide"><Icon name="search" size={17} /><input name="busqueda-inventario" placeholder="Buscar ingrediente o suministro…" aria-label="Buscar inventario" value={query} onChange={(event) => setQuery(event.target.value)} /></div><div className="filter-select"><Icon name="arrow" size={15} /><select aria-label="Filtrar tipo" value={type} onChange={(event) => setType(event.target.value)}>{['Todos', 'Ingrediente', 'Suministro'].map((value) => <option key={value}>{value}</option>)}</select></div></div>
    <div className="inventory-layout"><section className="panel inventory-table"><PanelHeading title="Existencias actuales" description="El stock viene de los movimientos registrados en SQLite." /><div className="table-scroll"><table><thead><tr>{['Artículo', 'Tipo', 'Stock actual', 'Mínimo', 'Estado', 'Acciones'].map((label) => <th key={label}>{label}</th>)}</tr></thead><tbody>{items.map((item) => { const current = stock[item.id]; const status = getInventoryStatus(item, current); const labels = { normal: 'En orden', reponer: 'Reponer', agotado: 'Agotado', inconsistente: 'Stock negativo' }; return <tr key={item.id}><td><strong>{item.name}</strong></td><td><span className="type-label">{item.type}</span></td><td><strong>{formatQuantity(current, item.unit)}</strong></td><td>{formatQuantity(item.minStock, item.unit)}</td><td><span className={`stock-state stock-state-${status.status}`}><span />{labels[status.status]}</span></td><td>{isCashier ? <span className="muted-action">Sólo consulta</span> : <div className="row-actions"><Button variant="primary" className="mini-action" onClick={() => openMovement(item, 'entrada')}>Entrada</Button><Button className="mini-action" onClick={() => openMovement(item, 'salida')}>Salida</Button></div>}</td></tr> })}</tbody></table></div></section><section className="panel movements-panel"><PanelHeading title="Últimos movimientos" description="Historial de entradas y salidas." /><div className="movement-list">{data.movements.slice(0, 5).map((movement) => <div className="movement-row" key={movement.id}><div className={`movement-icon ${movement.type}`}><Icon name="arrow" size={16} /></div><div><strong>{data.ingredients.find((item) => item.id === movement.itemId)?.name || 'Artículo'}</strong><span>{movement.reason}</span></div><b className={movement.type === 'entrada' ? 'movement-positive' : 'movement-negative'}>{movement.type === 'entrada' ? '+' : '-'}{formatQuantity(movement.quantity, movement.unit)}</b></div>)}</div></section></div>
    <Modal open={Boolean(modal)} title={modal === 'request' ? 'Solicitar reposición' : movementType === 'entrada' ? 'Registrar entrada' : 'Registrar salida'} description={selected ? `${selected.name} · unidad ${selected.unit}` : ''} onClose={() => setModal(null)}><form className="form-grid" onSubmit={submit}>{modal === 'request' && <label className="form-span-2">Artículo<select aria-label="Artículo" value={selected?.id || ''} onChange={(event) => setSelectedId(event.target.value)}>{data.ingredients.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.unit}</option>)}</select></label>}<label>Cantidad<input aria-label="Cantidad" required type="number" min="0.01" step="0.01" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>{modal !== 'request' && <label>Unidad<input value={selected?.unit || ''} disabled readOnly /></label>}<label className="form-span-2">Motivo<textarea aria-label="Motivo" rows="3" value={reason} onChange={(event) => setReason(event.target.value)} /></label><div className="modal-actions"><Button type="button" onClick={() => setModal(null)}>Cancelar</Button><Button variant="primary" icon="check" type="submit">{modal === 'request' ? 'Enviar solicitud' : 'Guardar movimiento'}</Button></div></form></Modal>
  </>
}
