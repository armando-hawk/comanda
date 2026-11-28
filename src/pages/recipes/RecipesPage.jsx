import { useEffect, useState } from 'react'
import { useAppContext } from '../../app/AppContext'
import { validateRecipeLines } from '../../utils/alerts'
import { unitOptionsForItem } from '../../utils/conversions'
import { Button, PanelHeading, QuantityInput, SectionHeader, formatQuantity } from '../../components/ui/Shared'
import Icon from '../../components/ui/Icon'

export default function RecipesPage() {
  // Las recetas se editan en memoria y se validan antes de enviarse al servidor.
  const { user, data, actions } = useAppContext()
  const canEdit = user?.role === 'administrador'
  const [productId, setProductId] = useState(data.products[0]?.id || '')
  const [lines, setLines] = useState([])
  const [errors, setErrors] = useState([])

  // Si aún no hay producto seleccionado, se elige el primero disponible.
  useEffect(() => { if (!productId && data.products[0]?.id) setProductId(data.products[0].id) }, [data.products, productId])
  // Cambiar de producto carga una copia editable de sus líneas actuales.
  useEffect(() => { setLines((data.recipes[productId] || []).map((line) => ({ ...line }))); setErrors([]) }, [data.recipes, productId])

  const product = data.products.find((item) => item.id === productId)
  const withoutRecipe = data.products.filter((item) => !data.recipes[item.id]?.length)
  const withRecipe = data.products.filter((item) => data.recipes[item.id]?.length)

  function updateLine(index, patch) { setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line)) }
  async function save() { const normalizedLines = lines.map((line) => ({ ...line, quantity: line.quantity === '' ? '' : Number(line.quantity) })); const nextErrors = validateRecipeLines(normalizedLines, data.ingredients); setErrors(nextErrors); if (!nextErrors.length) await actions.saveRecipe(productId, normalizedLines) }
  const productButton = (item) => <button className={`recipe-product ${item.id === productId ? 'active' : ''}`} type="button" key={item.id} onClick={() => setProductId(item.id)}><span className="recipe-product-initials">{item.name.slice(0, 2).toUpperCase()}</span><span className="recipe-product-copy"><strong>{item.name}</strong><small>{data.recipes[item.id]?.length ? `${data.recipes[item.id].length} artículos` : 'Sin receta'}</small></span><Icon name={data.recipes[item.id]?.length ? 'check' : 'arrow'} size={16} /></button>

  return <>
    <SectionHeader eyebrow="Consumo por venta" title="Recetas y consumo" description={canEdit ? 'Define qué se descuenta del inventario por cada producto vendido.' : 'Consulta las recetas vigentes y el consumo de cada producto.'} action={<div className="policy-pill"><Icon name="basket" size={16} />{canEdit ? ' Descuento al confirmar' : ' Sólo lectura'}</div>} />
    <div className="recipe-layout">
      <aside className="panel recipe-products-panel"><PanelHeading title="Productos" description="Elige una receta para consultarla o editarla." />{withoutRecipe.length > 0 && <><h3 className="recipe-group-title">Sin receta</h3><div className="recipe-product-list">{withoutRecipe.map(productButton)}</div></>}{withRecipe.length > 0 && <><h3 className="recipe-group-title">Con receta</h3><div className="recipe-product-list">{withRecipe.map(productButton)}</div></>}</aside>
      <section className="panel recipe-editor">
        <div className="recipe-editor-header"><PanelHeading title="Editor de receta" description="Usa unidades compatibles con cada artículo." /><select aria-label="Seleccionar producto" value={productId} onChange={(event) => setProductId(event.target.value)} disabled={!canEdit}>{data.products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
        <div className="recipe-product-banner"><div className="recipe-product-icon">{product?.name?.slice(0, 2).toUpperCase() || '--'}</div><div><strong>{product?.name || 'Producto'}</strong><span>Precio de venta · {product ? formatQuantity(product.price, 'MXN') : '—'}</span></div></div>
        <div className="recipe-lines"><div className="recipe-line-head"><span>Ingrediente o suministro</span><span>Cantidad</span><span>Unidad</span><span /></div>{lines.map((line, index) => {
          const item = data.ingredients.find((entry) => entry.id === line.itemId)
          const lineErrors = errors.filter((error) => error.index === index)
          const units = unitOptionsForItem(item || line)
          return <div className={`recipe-line ${lineErrors.length ? 'has-error' : ''}`} key={`${line.itemId}-${index}`}><div><select aria-label={`Ingrediente ${index + 1}`} value={line.itemId} disabled={!canEdit} onChange={(event) => { const next = data.ingredients.find((entry) => entry.id === event.target.value); updateLine(index, { itemId: event.target.value, unit: next?.unit }) }}>{data.ingredients.map((ingredient) => <option key={ingredient.id} value={ingredient.id}>{ingredient.name} · {ingredient.type}</option>)}</select>{lineErrors.find((error) => error.field === 'itemId') && <small className="field-error">{lineErrors.find((error) => error.field === 'itemId').message}</small>}</div><div><QuantityInput ariaLabel={`Cantidad ${index + 1}`} value={line.quantity} min={0} onChange={(value) => updateLine(index, { quantity: value })} />{lineErrors.find((error) => error.field === 'quantity') && <small className="field-error">{lineErrors.find((error) => error.field === 'quantity').message}</small>}</div>{item?.measurementFamily === 'unidades' || ['pza', 'pieza'].includes(item?.unit) ? <span className="unit-static" aria-label={`Unidad ${index + 1}`}>{item.countLabelPlural || 'piezas'}</span> : <select className="recipe-unit-select" aria-label={`Unidad ${index + 1}`} value={line.unit} disabled={!canEdit} onChange={(event) => updateLine(index, { unit: event.target.value })}>{units.map((unit) => <option key={unit.value} value={unit.value}>{unit.label}</option>)}</select>}<button className="mini-icon-button danger" type="button" aria-label={`Eliminar ingrediente ${index + 1}`} disabled={!canEdit} onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}><Icon name="trash" size={16} /></button></div>
        })}</div>
        <button className="add-line" type="button" disabled={!canEdit} onClick={() => { const first = data.ingredients[0]; if (first) setLines((current) => [...current, { itemId: first.id, quantity: 1, unit: first.unit }]) }}><Icon name="plus" size={16} /> Agregar ingrediente</button>
        <div className="recipe-footer"><span>Las piezas son discretas; kg/g y L/ml se convierten automáticamente.</span><Button variant="primary" icon="check" disabled={!canEdit} onClick={save}>Guardar receta</Button></div>
      </section>
    </div>
  </>
}
