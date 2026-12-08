import { useState } from 'react'
import { Button, Form } from 'react-bootstrap'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { dailyId, recordInput, today, wasteReasons } from "./domain.js"
import { Editor, NumberField, Panel, ProductSelect, RecordsTable } from './shared.jsx'

export function RecordEditor({ record, records, products, save, onClose }) {
  const [form, setForm] = useState(record ?? {
    date: today(), productId: '', produced: '', sold: '', wasted: '', earlySellOut: false, reason: '', notes: ''
  })
  const field = key => value => setForm(current => ({ ...current, [key]: value }))
  const left = form.produced !== '' && form.sold !== '' && Number(form.produced) >= Number(form.sold) ?
    Number(form.produced) - Number(form.sold) : null
  const available = products.filter(product => !product.archived || product.id === record?.productId)
  async function submit() {
    const value = recordInput(form)
    const id = dailyId(value.date, value.productId)
    if (!record && records.some(row => row.id === id)) throw new Error('This product already has a record for that date. Open the existing record to edit it.')
    await save('records', id, value, record?.revision, record ? 'Daily record updated.' : 'Daily record saved.')
  }
  return <Editor title={record ? 'Edit daily record' : 'New daily record'} onClose={onClose} onSave={submit} submit="Save record">
    <div className="field-pair">
      <Form.Group controlId="record-date"><Form.Label>Date</Form.Label><Form.Control type="date" required max={today()}
        value={form.date} disabled={Boolean(record)} onChange={event => field('date')(event.target.value)} /></Form.Group>
      <fieldset disabled={Boolean(record)}><ProductSelect name="record-product" products={available} value={form.productId} onChange={field('productId')} /></fieldset>
    </div>
    <div className="field-pair">
      <NumberField name="produced" label="Produced" value={form.produced} onChange={field('produced')} />
      <NumberField name="sold" label="Sold" value={form.sold} onChange={field('sold')} />
    </div>
    <div className="form-summary"><span>Calculated leftover</span><strong>{left ?? '—'}{left !== null ? ' units' : ''}</strong></div>
    <div className="field-pair">
      <NumberField name="discarded" label="Discarded (optional)" value={form.wasted} onChange={field('wasted')} required={false} />
      {Number(form.wasted) > 0 && <Form.Group controlId="waste-reason"><Form.Label>Waste reason</Form.Label>
        <Form.Select required value={form.reason} onChange={event => field('reason')(event.target.value)}>
          <option value="">Choose a reason</option>{wasteReasons.map(reason => <option key={reason}>{reason}</option>)}
        </Form.Select></Form.Group>}
    </div>
    <Form.Check id="early" label="Sold out early" checked={form.earlySellOut} onChange={event => field('earlySellOut')(event.target.checked)} />
    <Form.Group controlId="record-notes"><Form.Label>Notes (optional)</Form.Label>
      <Form.Control as="textarea" rows={2} maxLength={240} value={form.notes} onChange={event => field('notes')(event.target.value)} /></Form.Group>
  </Editor>
}

function RecordList({ records, products, onEdit, onDelete }) {
  const [page, setPage] = useState(0)
  const pageSize = 15
  const pages = Math.max(1, Math.ceil(records.length / pageSize))
  const current = Math.min(page, pages - 1)
  return <>
    <RecordsTable records={records.slice(current * pageSize, (current + 1) * pageSize)} products={products} onEdit={onEdit} onDelete={onDelete} notes />
    {pages > 1 && <div className="pagination-row"><span>Page {current + 1} of {pages}</span>
      <Button variant="outline-secondary" size="sm" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)}><ChevronLeft size={15} /></Button>
      <Button variant="outline-secondary" size="sm" aria-label="Next page" disabled={current + 1 === pages} onClick={() => setPage(current + 1)}><ChevronRight size={15} /></Button>
    </div>}
  </>
}

export function Records({ products, records, onEdit, onDelete }) {
  const [product, setProduct] = useState('')
  const [date, setDate] = useState('')
  const visible = records.filter(record => (!product || record.productId === product) && (!date || date === record.date))
  return <Panel title="Daily records" detail="One entry per product and bakery day">
    <div className="filters">
      <ProductSelect all name="filter-product" products={products} value={product} onChange={setProduct} />
      <Form.Group controlId="filter-date"><Form.Label>Date</Form.Label><Form.Control type="date" value={date} onChange={event => setDate(event.target.value)} /></Form.Group>
      <Button variant="outline-secondary" onClick={() => { setDate(''); setProduct('') }}>Clear filters</Button>
    </div>
    <RecordList key={product + date} records={visible} products={products} onEdit={onEdit} onDelete={onDelete} />
  </Panel>
}
