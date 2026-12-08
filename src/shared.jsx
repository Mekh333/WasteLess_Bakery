import { useState } from 'react'
import { Alert, Button, Form, Modal } from 'react-bootstrap'
import { ArrowDown, ArrowUp, Croissant, Inbox } from 'lucide-react'
import { errorMessage } from './errors.js'
import { formatDate, leftover, soldOut, units } from './domain.js'

export function Brand() {
  return <div className="brand"><span className="brand-mark"><Croissant size={24} strokeWidth={1.7} /></span><span>WasteLess<small>BAKERY</small></span></div>
}

export function Empty({ title, children }) {
  return <div className="empty"><Inbox size={24} /><strong>{title}</strong>{children && <span>{children}</span>}</div>
}

export function Panel({ title, detail, action, children, className = '' }) {
  return <section className={'panel ' + className}>
    <div className="panel-head"><div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>
    {children}
  </section>
}

export function NumberField({ name, label, value, onChange, min = 0, max = 1000000, required = true }) {
  return <Form.Group controlId={name}>
    <Form.Label>{label}</Form.Label>
    <Form.Control type="number" inputMode="numeric" min={min} max={max} step="1" required={required}
      value={value} onChange={event => onChange(event.target.value)} />
  </Form.Group>
}

export function ProductSelect({ name, label = 'Product', value, products, onChange, all = false }) {
  return <Form.Group controlId={name}>
    <Form.Label>{label}</Form.Label>
    <Form.Select value={value} required={!all} onChange={event => onChange(event.target.value)}>
      <option value="">{all ? 'All products' : 'Choose a product'}</option>
      {products.map(product => <option key={product.id} value={product.id}>{product.name}{product.archived ? ' (archived)' : ''}</option>)}
    </Form.Select>
  </Form.Group>
}

export function Editor({ title, description, submit = 'Save', danger, children, onClose, onSave }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function save(event) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await onSave()
      onClose()
    } catch (failure) {
      setError(errorMessage(failure))
      setPending(false)
    }
  }
  return <Modal show centered onHide={() => { if (!pending) onClose() }} backdrop={pending ? 'static' : true} keyboard={!pending}>
    <Form onSubmit={save}>
      <Modal.Header closeButton={!pending}><Modal.Title as="h2">{title}</Modal.Title></Modal.Header>
      <Modal.Body>
        {description && <p className="editor-detail">{description}</p>}
        {error && <Alert variant="danger" role="alert">{error}</Alert>}
        <fieldset disabled={pending} className="form-stack">{children}</fieldset>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={pending}>{pending ? 'Saving…' : submit}</Button>
      </Modal.Footer>
    </Form>
  </Modal>
}

export function RecordsTable({ records, products, onEdit, onDelete, notes = false }) {
  const names = Object.fromEntries(products.map(product => [product.id, product.name]))
  if (!records.length) return <Empty title="No daily records" />
  return <div className="table-responsive"><table className="data-table">
    <thead><tr><th scope="col">Product</th><th scope="col">Date</th><th scope="col">Produced</th><th scope="col">Sold</th>
      <th scope="col">Leftover</th><th scope="col">Discarded</th><th scope="col">Status</th>{notes && <th scope="col">Reason / notes</th>}
      {onEdit && <th scope="col"><span className="visually-hidden">Actions</span></th>}</tr></thead>
    <tbody>{records.map(record => <tr key={record.id}>
      <th scope="row">{names[record.productId] ?? record.productId}</th>
      <td className="nowrap">{formatDate(record.date)}</td><td>{units(record.produced)}</td><td>{units(record.sold)}</td>
      <td>{units(leftover(record))}</td><td>{units(record.wasted)}</td>
      <td>{record.earlySellOut ? <span className="status amber">Early sell-out</span> :
        soldOut(record) ? <span className="status green">Sold out</span> :
          record.produced === 0 ? <span className="status neutral">No production</span> : <span className="status neutral">Leftovers</span>}</td>
      {notes && <td className="record-note">{[record.reason, record.notes].filter(Boolean).join(' · ') || '—'}</td>}
      {onEdit && <td><div className="table-actions"><Button variant="link" size="sm" onClick={() => onEdit(record)}>Edit<span className="visually-hidden"> {names[record.productId]} {formatDate(record.date)}</span></Button>
        {onDelete && <Button variant="link" size="sm" className="text-danger" onClick={() => onDelete(record)}>Delete<span className="visually-hidden"> {names[record.productId]} {formatDate(record.date)}</span></Button>}</div></td>}
    </tr>)}</tbody>
  </table></div>
}

export function Delta({ change, invert }) {
  if (!change) return <span className="delta neutral">0</span>
  const Icon = change > 0 ? ArrowUp : ArrowDown
  return <span className={'delta ' + ((invert ? change < 0 : change > 0) ? 'green' : 'amber')}><Icon size={12} />{units(Math.abs(change))}</span>
}
