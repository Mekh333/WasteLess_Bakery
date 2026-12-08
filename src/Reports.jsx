import { useState } from 'react'
import { Alert, Button, Form } from 'react-bootstrap'
import { Download } from 'lucide-react'
import { byProduct, dailyStats, Trend } from './Dashboard.jsx'
import { csv, formatDate, percentage, shiftDate, summarize, today, units, validDate } from './domain.js'
import { Empty, Panel, ProductSelect } from './shared.jsx'

export function Reports({ products, records }) {
  const [from, setFrom] = useState(shiftDate(today(), -30))
  const [to, setTo] = useState(today())
  const [product, setProduct] = useState('')
  const rangeValid = validDate(from) && validDate(to) && from <= to && from >= shiftDate(to, -365) && to <= today()
  const rows = rangeValid ? records.filter(record => record.date >= from && record.date <= to && (!product || record.productId === product)) : []
  const stats = summarize(rows)
  const breakdown = byProduct(rows, products).sort((a, b) => b.wasted - a.wasted)
  const days = rangeValid ? dailyStats(rows, from, to) : []
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\uFEFF', csv(rows, products)], { type: 'text/csv;charset=utf-8' }))
    link.download = 'wasteless-records-' + from + '-to-' + to + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return <>
    <Panel title="Report filters" action={<Button variant="outline-secondary" disabled={!rows.length} onClick={download}><Download size={16} /> Export CSV</Button>}>
      <div className="filters">
        <Form.Group controlId="from"><Form.Label>From</Form.Label><Form.Control type="date" value={from} max={today()} onChange={event => setFrom(event.target.value)} /></Form.Group>
        <Form.Group controlId="to"><Form.Label>To</Form.Label><Form.Control type="date" value={to} max={today()} onChange={event => setTo(event.target.value)} /></Form.Group>
        <ProductSelect all name="report-product" products={products} value={product} onChange={setProduct} />
      </div>
    </Panel>
    {!rangeValid && <Alert variant="warning">Choose an ordered date range of up to 366 days ending today or earlier.</Alert>}
    {rangeValid && <>
      <div className="metrics report-metrics">
        {[['Produced', units(stats.produced)], ['Sold', units(stats.sold)], ['Leftover rate', percentage(stats.leftoverRate)], ['Discard rate', percentage(stats.wasteRate)]]
          .map(([label, value]) => <div className="metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <Panel title="Performance by product" detail="Rates use total produced units for each product.">
        {breakdown.length ? <div className="table-responsive"><table className="data-table">
          <thead><tr>{['Product', 'Produced', 'Sold', 'Leftover', 'Leftover rate', 'Discarded', 'Sell-outs', 'Early'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{breakdown.map(item => <tr key={item.id}><th scope="row">{item.name}</th><td>{units(item.produced)}</td><td>{units(item.sold)}</td>
            <td>{units(item.leftover)}</td><td>{percentage(item.leftoverRate)}</td><td>{units(item.wasted)}</td><td>{item.soldOut}</td><td>{item.earlySellOut}</td></tr>)}</tbody>
        </table></div> : <Empty title="No records in this range" />}
      </Panel>
      {days.length <= 31 && <Panel title="Daily trend" detail="Produced, sold and leftover units"><Trend days={days} /></Panel>}
      <Panel title="Daily totals" detail="Dates with a saved daily record">
        {rows.length ? <details className="report-details"><summary>Show daily totals</summary><div className="table-responsive"><table className="data-table">
          <thead><tr>{['Date', 'Produced', 'Sold', 'Leftover', 'Discarded', 'Sell-outs', 'Early'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{days.filter(day => day.count).map(day => <tr key={day.date}><th scope="row">{formatDate(day.date, true)}</th>
            <td>{units(day.produced)}</td><td>{units(day.sold)}</td><td>{units(day.leftover)}</td><td>{units(day.wasted)}</td><td>{day.soldOut}</td><td>{day.earlySellOut}</td></tr>)}</tbody>
        </table></div></details> : <Empty title="No daily totals to show" />}
      </Panel>
    </>}
  </>
}
