import { useState } from 'react'
import { Alert, Button, Form } from 'react-bootstrap'
import { CalendarDays, Save } from 'lucide-react'
import { dailyId, formatDate, percentage, planInput, recommend, shiftDate, soldOut, today, units, validDate, weekday } from './domain.js'
import { Empty, NumberField, Panel, ProductSelect } from './shared.jsx'
import { errorMessage } from './errors.js'

function Recommendation({ target, product, records, existing, save }) {
  const [margin, setMargin] = useState(existing?.margin ?? 10)
  const [quantityOverride, setQuantityOverride] = useState(existing?.planned ?? null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const validMargin = /^\d+$/.test(String(margin)) && Number(margin) <= 100
  const result = recommend(records, product.id, target, validMargin ? margin : 0)
  const planned = quantityOverride ?? (validMargin ? result.suggested : null) ?? ''
  async function submit(event) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const value = planInput({ date: target, productId: product.id, margin, planned }, result)
      await save('plans', dailyId(target, product.id), value, existing?.revision, 'Production plan saved.')
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setPending(false)
    }
  }
  return <div className="planner-grid">
    <Panel title="Recommended quantity" detail={product.name + ' · ' + formatDate(target, true)}>
      <div className="planner-inner">
        <div className="suggestion"><strong>{validMargin && result.suggested !== null ? units(result.suggested) : '—'}</strong>
          <span>{result.suggested === null ? 'Manual quantity needed' : 'units suggested'}</span></div>
        <div className="form-summary"><span>Average {weekday(target)} sales</span><strong>{result.average === null ? '—' :
          new Intl.NumberFormat('en-AU', { maximumFractionDigits: 1 }).format(result.average) + ' units'}</strong></div>
        <div className="form-summary"><span>Historical records used</span><strong>{result.samples.length} / 8</strong></div>
        {!result.samples.length && <p className="note">Enter a quantity based on orders or your production judgement.</p>}
        {result.samples.length === 1 && <p className="note">Only one comparable record is available. Review the quantity before saving.</p>}
        {result.sellOuts > 0 && <Alert variant="warning" className="planner-alert">{result.sellOuts} past sell-out{result.sellOuts === 1 ? '' : 's'}. Actual demand may have been higher.</Alert>}
      </div>
    </Panel>
    <Panel title="Set the production plan" detail="Adjust the safety margin and confirm the final quantity.">
      <Form className="planner-inner form-stack" onSubmit={submit}>
        {error && <Alert variant="danger" role="alert">{error}</Alert>}
        <fieldset className="form-stack" disabled={pending}>
          <NumberField name="margin" label="Safety margin (%)" value={margin} max={100} onChange={setMargin} />
          <NumberField name="planned" label="Final planned quantity" value={planned} max={2000000} onChange={setQuantityOverride} />
          {result.suggested !== null && quantityOverride !== null && <Button variant="outline-secondary" size="sm" onClick={() => setQuantityOverride(null)}>Use suggested quantity</Button>}
          <Button type="submit" variant="primary"><Save size={16} />{pending ? 'Saving…' : 'Save plan'}</Button>
        </fieldset>
      </Form>
    </Panel>
    <Panel title="Comparable sales history" detail="Up to eight earlier dates on the same weekday" className="planner-history">
      {result.samples.length ? <div className="table-responsive"><table className="data-table">
        <thead><tr><th scope="col">Date</th><th scope="col">Produced</th><th scope="col">Sold</th><th scope="col">Status</th></tr></thead>
        <tbody>{result.samples.map(record => <tr key={record.id}><th scope="row">{formatDate(record.date, true)}</th>
          <td>{units(record.produced)}</td><td>{units(record.sold)}</td><td>{record.earlySellOut ? 'Early sell-out' : soldOut(record) ? 'Sold out' : 'Leftovers'}</td></tr>)}</tbody>
      </table></div> : <Empty title="No matching sales history" />}
    </Panel>
  </div>
}

export function Planner({ products, records, plans, manager, save, onDelete }) {
  const [date, setDate] = useState(shiftDate(today(), 1))
  const active = products.filter(product => !product.archived)
  const [selected, setSelected] = useState(active[0]?.id ?? '')
  const product = active.find(item => item.id === selected)
  const existing = product && plans.find(plan => plan.id === dailyId(date, product.id))
  const productMap = Object.fromEntries(products.map(item => [item.id, item]))
  return <>
    {manager && <Panel title="Planning date and product" action={<span className="small-icon"><CalendarDays size={18} /></span>}>
      <div className="filters">
        <Form.Group controlId="plan-date"><Form.Label>Production date</Form.Label>
          <Form.Control type="date" min={today()} value={date} onChange={event => setDate(event.target.value)} /></Form.Group>
        <ProductSelect name="plan-product" products={active} value={selected} onChange={setSelected} />
      </div>
    </Panel>}
    {manager && (validDate(date) && date >= today() && product ?
      <Recommendation key={date + product.id + (existing?.revision ?? 0)} target={date} product={product} existing={existing} save={save} records={records} /> :
      <Panel title="Recommendation"><Empty title="Choose a valid date and an active product" /></Panel>)}
    <Panel title="Saved production plans" detail={manager ? 'Final quantities and the inputs used to set them' : 'Production quantities set by your manager'}>
      {plans.length ? <div className="table-responsive"><table className="data-table">
        <thead><tr><th scope="col">Date</th><th scope="col">Product</th><th scope="col">Suggested</th><th scope="col">Margin</th><th scope="col">Planned</th>
          {manager && <th scope="col"><span className="visually-hidden">Actions</span></th>}</tr></thead>
        <tbody>{plans.map(plan => <tr key={plan.id}><th scope="row" className="nowrap">{formatDate(plan.date, true)}</th>
          <td>{productMap[plan.productId]?.name ?? plan.productId}</td><td>{plan.suggested === null ? 'Manual' : units(plan.suggested)}</td>
          <td>{percentage(plan.margin)}</td><td><strong>{units(plan.planned)}</strong></td>
          {manager && <td><div className="table-actions">
            {plan.date >= today() && !productMap[plan.productId]?.archived && <Button variant="link" size="sm" onClick={() => { setDate(plan.date); setSelected(plan.productId) }}>Edit plan</Button>}
            <Button variant="link" size="sm" className="text-danger" onClick={() => onDelete(plan)}>Delete plan</Button>
          </div></td>}
        </tr>)}</tbody>
      </table></div> : <Empty title="No saved plans" />}
    </Panel>
  </>
}
