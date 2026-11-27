import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAppContext } from '../../app/AppContext'
import { Button, PanelHeading, SectionHeader, formatCurrency } from '../../components/ui/Shared'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'

const emptyProduct = { name: '', category: '', price: '', available: true, description: '' }
const availabilityLabels = { disponible: 'Disponible', sin_stock: 'No disponible por inventario', deshabilitado: 'Deshabilitado temporalmente', sin_receta: 'Sin receta completa', receta_incompleta: 'Sin receta completa' }

function manualAvailableFor(product) { return product.manualAvailable ?? product.available ?? true }
function availabilityLabel(product) { return availabilityLabels[product.availabilityStatus] || (product.available ? 'Disponible' : 'No disponible') }

export default function CatalogPage() {
  const { user, data, actions } = useAppContext()
  const isAdministrator = user?.role === 'administrador'
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyProduct)
  const [newCategory, setNewCategory] = useState('')
  const products = useMemo(() => data.products.filter((product) => `${product.name} ${product.category}`.toLowerCase().includes(query.toLowerCase())), [data.products, query])

  function openForm(product = null) {
    setEditing(product)
    setForm(product ? { ...product, available: manualAvailableFor(product) } : { ...emptyProduct, category: data.categories[0] || '' })
    setFormOpen(true)
  }

  async function save(event) {
    event.preventDefault()
    const result = editing ? await actions.updateProduct({ ...form, id: editing.id, price: Number(form.price) }) : await actions.addProduct({ ...form, price: Number(form.price) })
    if (result) setFormOpen(false)
  }

  async function toggleManualAvailability(product) {
    await actions.updateProduct({ ...product, available: !manualAvailableFor(product), price: Number(product.price) })
  }

  function archive(product) {
    if (window.confirm(`¿Archivar “${product.name}”? Se conservará su historial y dejará de aparecer en el catálogo activo.`)) actions.archiveProduct(product.id)
  }

  return <>
    <SectionHeader eyebrow="Oferta del restaurante" title="Catálogo" description="Administra lo que vendes y mantén tus precios al día." action={<Button variant="primary" icon="plus" onClick={() => openForm()}>Nuevo producto</Button>} />
    <div className="toolbar-row"><div className="search-field search-wide"><Icon name="search" size={17} /><input name="busqueda-catalogo" placeholder="Buscar por nombre o categoría…" aria-label="Buscar productos" value={query} onChange={(event) => setQuery(event.target.value)} /></div><span className="result-count">{products.length} productos</span></div>
    <section className="category-management panel"><PanelHeading title="Categorías" description="Organiza el catálogo sin duplicar nombres." /><div className="category-management-list">{data.categories.map((category) => <div className="category-management-row" key={category}><span>{category}</span><button className="mini-action button button-secondary" type="button" onClick={() => { const next = window.prompt('Nombre de la categoría', category); if (next?.trim() && next.trim() !== category) actions.updateCategory(category, next.trim()) }}>Editar</button><button className="mini-action button button-secondary" type="button" onClick={() => actions.deleteCategory(category)}>Eliminar</button></div>)}</div><form className="category-add-form" onSubmit={(event) => { event.preventDefault(); if (newCategory.trim()) { actions.addCategory(newCategory.trim()); setNewCategory('') } }}><input aria-label="Nueva categoría" placeholder="Nueva categoría" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} /><Button type="submit">Agregar categoría</Button></form></section>
    <section className="catalog-table panel"><PanelHeading title="Productos" description="Los productos archivados no aparecen en el catálogo activo." /><div className="table-scroll"><table><thead><tr>{['Producto', 'Categoría', 'Precio', 'Receta', 'Disponibilidad', 'Control manual', 'Acciones'].map((label) => <th key={label}>{label}</th>)}</tr></thead><tbody>{products.map((product) => { const manualAvailable = manualAvailableFor(product); return <tr key={product.id}><td><div className="product-table-cell"><div className="table-product-icon"><Icon name="utensils" size={17} /></div><div><strong>{product.name}</strong><span>{product.description}</span></div></div></td><td>{product.category}</td><td><strong>{formatCurrency(product.price)}</strong></td><td><Link className="recipe-link" to={`/recetas?producto=${product.id}`}>{product.hasCompleteRecipe === false ? 'Sin receta completa' : `${data.recipes[product.id]?.length || 0} ingredientes`}</Link></td><td><span className={`availability-label availability-${product.availabilityStatus || (product.available ? 'disponible' : 'sin_stock')}`}>{availabilityLabel(product)}</span></td><td>{isAdministrator ? <button className={`availability-toggle ${manualAvailable ? 'is-enabled' : 'is-disabled'}`} type="button" role="switch" aria-checked={manualAvailable} aria-label={`${manualAvailable ? 'Deshabilitar' : 'Habilitar'} ${product.name}`} onClick={() => toggleManualAvailability(product)}>{manualAvailable ? 'Habilitado' : 'Deshabilitado temporalmente'}</button> : <span className="muted-action">Sólo administración</span>}</td><td><div className="row-actions"><button className="mini-icon-button" type="button" aria-label={`Editar ${product.name}`} onClick={() => openForm(product)}><Icon name="edit" size={16} /></button>{isAdministrator && <button className="mini-icon-button danger" type="button" aria-label={`Archivar ${product.name}`} onClick={() => archive(product)}><Icon name="trash" size={16} /></button>}</div></td></tr> })}</tbody></table></div>{!products.length && <div className="empty-state compact"><Icon name="search" size={25} /><strong>No encontramos productos.</strong></div>}</section>
    <Modal open={formOpen} title={editing ? 'Editar producto' : 'Crear producto'} description="Completa los datos que verá caja." onClose={() => setFormOpen(false)}><form className="form-grid" onSubmit={save}><label>Nombre del producto<input aria-label="Nombre del producto" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>Categoría<select aria-label="Categoría" required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{data.categories.map((category) => <option value={category} key={category}>{category}</option>)}</select></label><label>Precio<input aria-label="Precio" required type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></label><label>Habilitación manual<select aria-label="Habilitación manual" value={String(form.available)} onChange={(event) => setForm({ ...form, available: event.target.value === 'true' })}><option value="true">Habilitado</option><option value="false">Deshabilitado temporalmente</option></select></label><label className="form-span-2">Descripción<textarea aria-label="Descripción" rows="3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><div className="modal-actions"><Button type="button" onClick={() => setFormOpen(false)}>Cancelar</Button><Button variant="primary" icon="check" type="submit">Guardar producto</Button></div></form></Modal>
  </>
}
