import { useState } from 'react'
import { Button, Form } from 'react-bootstrap'
import { Archive, Cookie, Croissant, Sandwich, Search, Wheat } from 'lucide-react'
import { categories, productInput } from './domain.js'
import { Editor, Empty, Panel } from './shared.jsx'

const icons = { Pastry: Croissant, Bread: Wheat, Cake: Cookie, Other: Sandwich }

export function ProductEditor({ product, onClose, save }) {
  const [name, setName] = useState(product?.name ?? '')
  const [category, setCategory] = useState(product?.category ?? categories[0])
  async function submit() {
    const value = productInput({ name, category, archived: product?.archived })
    await save('products', product?.id ?? crypto.randomUUID(), value, product?.revision, product ? 'Product updated.' : 'Product added.')
  }
  return <Editor title={product ? 'Edit product' : 'Add product'} onClose={onClose} onSave={submit} submit="Save product">
    <Form.Group controlId="product-name"><Form.Label>Product name</Form.Label>
      <Form.Control required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></Form.Group>
    <Form.Group controlId="category"><Form.Label>Category</Form.Label>
      <Form.Select value={category} onChange={event => setCategory(event.target.value)}>
        {categories.map(item => <option key={item}>{item}</option>)}
      </Form.Select></Form.Group>
  </Editor>
}

export function Products({ products, manager, onEdit, onArchive }) {
  const [search, setSearch] = useState('')
  const [includeArchived, setIncludeArchived] = useState(false)
  const visible = products.filter(product => (includeArchived || !product.archived) &&
    product.name.toLowerCase().includes(search.trim().toLowerCase()))
  return <Panel title="Product catalogue" detail={products.filter(product => !product.archived).length + ' active products'}>
    <div className="filters catalogue-filters">
      <div className="search-field"><Search size={17} /><Form.Control aria-label="Search products" placeholder="Search products" value={search}
        onChange={event => setSearch(event.target.value)} /></div>
      <Form.Check id="show-archived" label="Show archived products" checked={includeArchived}
        onChange={event => setIncludeArchived(event.target.checked)} />
    </div>
    {visible.length ? <div className="table-responsive"><table className="data-table">
      <thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col">Status</th>{manager && <th scope="col"><span className="visually-hidden">Actions</span></th>}</tr></thead>
      <tbody>{visible.map(product => {
        const Icon = icons[product.category] ?? icons.Other
        return <tr key={product.id}><th scope="row"><div className="name-with-icon"><span className="metric-icon green"><Icon size={17} /></span>{product.name}</div></th>
          <td>{product.category}</td><td><span className={'status ' + (product.archived ? 'neutral' : 'green')}>{product.archived ? 'Archived' : 'Active'}</span></td>
          {manager && <td><div className="table-actions"><Button variant="link" size="sm" onClick={() => onEdit(product)}>Edit<span className="visually-hidden"> {product.name}</span></Button>
            <Button variant="link" size="sm" onClick={() => onArchive(product)}>{product.archived ? 'Restore' : 'Archive'} <Archive size={14} /><span className="visually-hidden"> {product.name}</span></Button></div></td>}
        </tr>
      })}</tbody>
    </table></div> : <Empty title="No products match your filters" />}
  </Panel>
}
