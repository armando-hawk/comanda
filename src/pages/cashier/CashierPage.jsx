import { useMemo, useState } from 'react'
import { useAppContext } from '../../app/AppContext'
import { getOrderTotal } from '../../utils/format'
import { getOrderTotals } from '../../utils/orders'
import { Button, PanelHeading, QuantityInput, SectionHeader, StatusBadge, formatCurrency } from '../../components/ui/Shared'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'

const amendableStatuses = new Set(['pendiente', 'en_preparacion'])

function discountLabel(order) {
  if (order.discountPercent !== null && order.discountPercent !== undefined && order.discount > 0) return `${order.discountPercent}% · −${formatCurrency(order.discount)}`
  if (order.discount > 0) return `Descuento histórico · −${formatCurrency(order.discount)}`
  return null
}

export default function CashierPage() {
  // Caja gestiona carrito, pagos y cambios de pedido mediante acciones transaccionales de la API.
  const { user, data, actions } = useAppContext()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Todas')
  const [orderFilter, setOrderFilter] = useState('Todas')
  const [cart, setCart] = useState([])
  const [notes, setNotes] = useState('')
  const [discount, setDiscount] = useState('')
  const [amendment, setAmendment] = useState(null)
  const [amendmentItems, setAmendmentItems] = useState([])
  const [amendmentReason, setAmendmentReason] = useState('')
  const [amendmentNotes, setAmendmentNotes] = useState('')
  const [acknowledgePreparation, setAcknowledgePreparation] = useState(false)
  const shift = data.shift
  const isAdministrator = user?.role === 'administrador'
  const canCreateOrders = isAdministrator || shift?.active
  const canAmendOrders = isAdministrator || shift?.active
  const products = useMemo(() => data.products.filter((product) => !product.archived && (category === 'Todas' || product.category === category) && product.name.toLowerCase().includes(query.toLowerCase())), [data.products, category, query])
  const totals = getOrderTotals(cart, discount)
  const orders = data.orders.filter((order) => orderFilter === 'Todas' || order.status === orderFilter)
  const amendmentTotal = getOrderTotals(amendmentItems, 0)
  const needsPreparationAcknowledgment = amendment?.order && ['en_preparacion', 'listo'].includes(amendment.order.status)

  function add(product) {
    if (!product || !product.available) return
    setCart((current) => current.some((item) => item.productId === product.id) ? current.map((item) => item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { productId: product.id, name: product.name, price: product.price, quantity: 1 }])
  }

  async function createOrder() {
    const result = await actions.createOrder(cart.map(({ productId, quantity }) => ({ productId, quantity })), notes, Number(discount) || 0)
    if (result) { setCart([]); setNotes(''); setDiscount('') }
  }

  function openModify(order) {
    setAmendment({ mode: 'modify', order })
    setAmendmentItems(order.items.map((item) => ({ productId: item.productId, name: item.name, price: item.price, quantity: item.quantity })))
    setAmendmentReason('')
    setAmendmentNotes(order.notes || '')
    setAcknowledgePreparation(false)
  }

  function openCancel(order) {
    setAmendment({ mode: 'cancel', order })
    setAmendmentItems([])
    setAmendmentReason('')
    setAmendmentNotes('')
    setAcknowledgePreparation(false)
  }

  async function submitAmendment(event) {
    event.preventDefault()
    if (amendment.mode === 'cancel') {
      const result = await actions.cancelOrder(amendment.order.id, { reason: amendmentReason.trim(), acknowledgePreparation })
      if (result) setAmendment(null)
      return
    }
    const result = await actions.modifyOrder(amendment.order.id, { items: amendmentItems.map(({ productId, quantity }) => ({ productId, quantity })), notes: amendmentNotes, reason: amendmentReason.trim(), acknowledgePreparation })
    if (result) setAmendment(null)
  }

  function updateAmendmentItem(index, patch) { setAmendmentItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item)) }
  function addAmendmentItem() {
    const product = data.products.find((item) => !item.archived && !amendmentItems.some((line) => line.productId === item.id) && item.available)
    if (product) setAmendmentItems((current) => [...current, { productId: product.id, name: product.name, price: product.price, quantity: 1 }])
  }
  function canAmend(order) { return canAmendOrders && amendableStatuses.has(order.status) && order.paymentStatus !== 'pagado' }
  function changeDiscount(value) { const numeric = Number(value); setDiscount(value === '' ? '' : Number.isFinite(numeric) ? String(Math.min(100, Math.max(0, numeric))) : '') }

  return <>
    <SectionHeader eyebrow="Operación de caja" title="Caja y pedidos" description="Arma el pedido, confirma el consumo y da seguimiento a cada orden." action={<div className={`shift-control ${isAdministrator || shift?.active ? 'shift-active' : ''}`}><span className="live-dot" />{isAdministrator ? 'Operación administrativa' : shift?.active ? 'Turno activo' : 'Turno cerrado'}</div>} />
    <div className="pos-layout">
      <section className="catalog-panel"><div className="pos-toolbar"><div className="search-field"><Icon name="search" size={17} /><input aria-label="Buscar producto" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar producto…" /></div><div className="category-tabs" role="tablist" aria-label="Categorías de productos">{['Todas', ...data.categories].map((item) => <button className={`category-tab ${category === item ? 'active' : ''}`} type="button" role="tab" aria-selected={category === item} key={item} onClick={() => setCategory(item)}>{item}</button>)}</div></div><div className="product-grid">{products.map((product) => { const available = product.available !== false; return <button className={`product-card ${available ? '' : 'product-card-unavailable'}`} type="button" key={product.id} aria-label={`${product.name} ${formatCurrency(product.price)}`} disabled={!available} onClick={() => add(product)}><div className="product-visual"><span>{product.name.split(' ').slice(0, 2).map((word) => word[0]).join('')}</span><Icon name="plus" size={16} /></div><div className="product-card-copy"><strong>{product.name}</strong><span>{product.description}</span><b>{formatCurrency(product.price)}</b>{!available && <small className="product-unavailable-label">No disponible por el momento</small>}</div></button> })}</div>{!products.length && <div className="empty-state"><Icon name="search" size={26} /><strong>No encontramos productos</strong></div>}</section>
      <aside className="order-panel"><div className="order-panel-head"><div><span className="eyebrow">Pedido actual</span><h2><Icon name="clipboard" size={19} /> Nueva orden</h2></div><span className="item-count">{cart.reduce((sum, item) => sum + item.quantity, 0)} artículos</span></div><div className="cart-items">{cart.map((item) => { const currentProduct = data.products.find((product) => product.id === item.productId); return <div className="cart-item" key={item.productId}><div className="cart-item-copy"><strong>{item.name}</strong><span>{formatCurrency(item.price)} c/u</span></div><div className="quantity-control"><button type="button" aria-label={`Quitar ${item.name}`} onClick={() => setCart((current) => current.map((entry) => entry.productId === item.productId ? { ...entry, quantity: entry.quantity - 1 } : entry).filter((entry) => entry.quantity > 0))}>−</button><b>{item.quantity}</b><button type="button" aria-label={`Agregar ${item.name}`} disabled={!currentProduct?.available} onClick={() => add(currentProduct)}>+</button></div><strong className="cart-line-total">{formatCurrency(item.price * item.quantity)}</strong></div> })}</div>{!cart.length && <div className="cart-empty"><Icon name="clipboard" size={27} /><strong>Tu pedido está vacío</strong><span>Selecciona productos del catálogo para comenzar.</span></div>}<label className="order-notes">Observaciones <textarea rows="2" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Ej. sin cebolla, salsa aparte…" /></label><label className="discount-field">Descuento manual (%)<input aria-label="Descuento manual" type="number" inputMode="decimal" min="0" max="100" step="0.01" placeholder="0" value={discount} onChange={(event) => changeDiscount(event.target.value)} /></label><div className="order-breakdown"><div><span>Subtotal</span><strong>{formatCurrency(totals.subtotal)}</strong></div><div><span>Descuento ({Number(discount) || 0}%)</span><strong>−{formatCurrency(totals.discount)}</strong></div><div className="order-total"><span>Total final</span><strong>{formatCurrency(totals.total)}</strong></div></div><Button variant="primary" icon="arrow" className="button-full" disabled={!cart.length || !canCreateOrders} onClick={createOrder}>Crear pedido</Button>{!canCreateOrders && <p className="helper-text">Necesitas un turno activo para crear pedidos.</p>}</aside>
    </div>
    <section className="panel orders-panel"><PanelHeading title="Pedidos recientes" description="Confirma, envía a cocina y registra el pago desde aquí." action={<select aria-label="Filtrar pedidos" value={orderFilter} onChange={(event) => setOrderFilter(event.target.value)}><option>Todas</option><option value="pendiente">Pendientes</option><option value="en_preparacion">En preparación</option><option value="listo">Listos</option><option value="cerrado">Cerrados</option><option value="cancelado">Cancelados</option></select>} /><div className="orders-table-wrap"><table><thead><tr>{['Orden', 'Detalle', 'Hora', 'Estado', 'Total', 'Acciones'].map((label) => <th key={label}>{label}</th>)}</tr></thead><tbody>{orders.map((order) => { const prepayment = order.status === 'pendiente' && order.paymentPolicy === 'before_preparation' && order.paymentStatus !== 'pagado'; const orderTotal = Number.isFinite(order.total) ? order.total : getOrderTotal(order); const discountText = discountLabel(order); return <tr key={order.id}><td><strong>#{order.number}</strong></td><td>{order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')}</td><td className="order-time">{new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit' }).format(new Date(order.createdAt))}</td><td><StatusBadge status={order.status} /></td><td className="order-total-cell"><strong>{formatCurrency(orderTotal)}</strong>{discountText && <span className="muted-action">{discountText}</span>}</td><td><div className="table-actions">{prepayment ? <Button className="mini-action" onClick={() => actions.registerPayment(order.id, 'Tarjeta')}>Cobrar</Button> : order.status === 'pendiente' && !order.consumptionApplied ? <Button variant="primary" className="mini-action" onClick={() => actions.confirmOrder(order.id)}>Confirmar</Button> : order.status === 'pendiente' ? <span className="muted-action">En cola de cocina</span> : order.status === 'listo' && order.paymentStatus !== 'pagado' ? <Button className="mini-action" onClick={() => actions.registerPayment(order.id, 'Tarjeta')}>Cobrar</Button> : order.paymentStatus === 'pagado' && order.status !== 'cerrado' ? <Button className="mini-action" onClick={() => actions.closeOrder(order.id)}>Cerrar</Button> : <span className="muted-action">{order.status === 'cancelado' ? 'Cancelada' : 'Finalizada'}</span>}{canAmend(order) && <><Button className="mini-action" onClick={() => openModify(order)}>Modificar</Button><Button className="mini-action danger-action" onClick={() => openCancel(order)}>Cancelar orden</Button></>}{order.paymentStatus === 'pagado' && order.status !== 'cerrado' && <span className="muted-action">Pagada: sin reembolso</span>}</div></td></tr> })}</tbody></table>{!orders.length && <div className="empty-state compact"><strong>No hay pedidos con este filtro.</strong></div>}</div></section>
    <Modal open={Boolean(amendment)} wide title={amendment?.mode === 'cancel' ? 'Cancelar orden' : 'Modificar orden'} description={amendment?.mode === 'cancel' ? 'La cancelación conserva el historial y aplica sólo las restituciones permitidas.' : 'Revisa los productos y cantidades antes de guardar el cambio.'} onClose={() => setAmendment(null)}>
      {amendment?.mode === 'modify' && <form className="form-grid" onSubmit={submitAmendment}><div className="form-span-2 amendment-lines">{amendmentItems.map((item, index) => { const currentOption = data.products.find((product) => product.id === item.productId); const options = data.products.filter((product) => !product.archived && product.available && product.id !== item.productId); return <div className="amendment-line" key={`${item.productId}-${index}`}><select aria-label={`Producto de modificación ${index + 1}`} value={item.productId} onChange={(event) => { const product = data.products.find((entry) => entry.id === event.target.value); updateAmendmentItem(index, { productId: event.target.value, name: product?.name, price: product?.price }) }}>{currentOption && <option value={currentOption.id}>{currentOption.name}</option>}{options.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select><QuantityInput ariaLabel={`Cantidad modificada ${index + 1}`} value={item.quantity} min={1} onChange={(value) => updateAmendmentItem(index, { quantity: value })} /><button className="mini-icon-button danger" type="button" aria-label={`Quitar producto modificado ${index + 1}`} onClick={() => setAmendmentItems((current) => current.filter((_, lineIndex) => lineIndex !== index))}><Icon name="trash" size={16} /></button></div> })}</div><button className="add-line" type="button" onClick={addAmendmentItem}><Icon name="plus" size={16} /> Agregar producto</button><label className="form-span-2">Motivo del cambio<input aria-label="Motivo del cambio" value={amendmentReason} onChange={(event) => setAmendmentReason(event.target.value)} /></label><label className="form-span-2">Observaciones<textarea aria-label="Observaciones de modificación" rows="2" value={amendmentNotes} onChange={(event) => setAmendmentNotes(event.target.value)} /></label>{needsPreparationAcknowledgment && <label className="check-field form-span-2"><input type="checkbox" checked={acknowledgePreparation} onChange={(event) => setAcknowledgePreparation(event.target.checked)} required />Confirmo que la preparación ya comenzó y acepto sus consecuencias operativas.</label>}<div className="form-span-2 amendment-total">Nuevo total: <strong>{formatCurrency(amendmentTotal.subtotal)}</strong></div><div className="modal-actions form-span-2"><Button type="button" onClick={() => setAmendment(null)}>Cerrar</Button><Button variant="primary" icon="check" type="submit">Guardar modificación</Button></div></form>}
      {amendment?.mode === 'cancel' && <form className="form-grid" onSubmit={submitAmendment}><p className="form-span-2 helper-text">La orden quedará cancelada y no aparecerá en la cola de cocina. Las órdenes en preparación no restauran inventario automáticamente.</p><label className="form-span-2">Motivo de cancelación<textarea aria-label="Motivo de cancelación" rows="3" required value={amendmentReason} onChange={(event) => setAmendmentReason(event.target.value)} /></label>{needsPreparationAcknowledgment && <label className="check-field form-span-2"><input type="checkbox" checked={acknowledgePreparation} onChange={(event) => setAcknowledgePreparation(event.target.checked)} required />Confirmo que la preparación ya comenzó y acepto sus consecuencias operativas.</label>}<div className="modal-actions"><Button type="button" onClick={() => setAmendment(null)}>Cerrar</Button><Button variant="primary" icon="check" type="submit">Confirmar cancelación</Button></div></form>}
    </Modal>
  </>
}
