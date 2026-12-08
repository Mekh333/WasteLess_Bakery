import { useId, useState } from 'react'
import { Button, Form } from 'react-bootstrap'
import { ArrowRight, ArrowUpRight, ChefHat, CircleDollarSign, Layers3, Package, Recycle, TrendingUp } from 'lucide-react'
import { formatDate, percentage, shiftDate, summarize, today, units } from './domain.js'
import { Delta, Empty, Panel, RecordsTable } from './shared.jsx'

const series = [
  { key: 'produced', label: 'Produced', colour: '#c5d5ca' },
  { key: 'sold', label: 'Sold', colour: '#315e4a' },
  { key: 'leftover', label: 'Leftover', colour: '#d68b59' }
]

export function Trend({ days }) {
  const chartId = useId()
  const graphHeight = 176
  const graphWidth = 690
  const plotX = 46
  const plotWidth = graphWidth - plotX - 9
  const maxValue = Math.max(1, ...days.map(day => day.produced))
  const power = 10 ** Math.floor(Math.log10(maxValue))
  const step = Math.max(1, Math.ceil(maxValue / power / 4) * power)
  const top = step * 4
  const slot = plotWidth / days.length
  const bar = Math.min(18, slot / 4)
  if (!days.some(day => day.count)) return <Empty title="No trend to show" />
  return <>
    <div className="chart-key">{series.map(item => <span key={item.key}><i style={{ backgroundColor: item.colour }} />{item.label}</span>)}</div>
    <div className="chart-wrap">
      <svg viewBox={'0 0 ' + graphWidth + ' 214'} className="trend" role="img" aria-labelledby={chartId}>
        <title id={chartId}>Daily produced, sold and leftover units. Full daily values are available on the reports page.</title>
        {[0, 1, 2, 3, 4].map(index => {
          const y = 8 + graphHeight - index * graphHeight / 4
          return <g key={index}><line x1={plotX} y1={y} x2={graphWidth - 8} y2={y} stroke="#eaece5" strokeDasharray={index ? '4 4' : undefined} />
            <text x={plotX - 8} y={y + 4} textAnchor="end">{units(index * step)}</text></g>
        })}
        {days.map((day, index) => <g key={day.date}>
          {series.map(({ key, label, colour }, offset) => {
            const height = day[key] * graphHeight / top
            return <rect key={key} x={plotX + (index + 0.5) * slot + (offset - 1.5) * (bar + 2)}
              y={8 + graphHeight - height} width={bar} height={height} rx="3" fill={colour}>
              <title>{formatDate(day.date)} · {label} {units(day[key])}</title></rect>
          })}
          {(days.length <= 8 || index % Math.ceil(days.length / 7) === 0) && <text x={plotX + (index + 0.5) * slot} y="207" textAnchor="middle">{formatDate(day.date)}</text>}
        </g>)}
      </svg>
    </div>
  </>
}

export function byProduct(records, products) {
  return products.map(product => {
    const rows = records.filter(record => record.productId === product.id)
    return { ...product, ...summarize(rows), count: rows.length }
  }).filter(product => product.count)
}

export function dailyStats(records, from, to) {
  const result = []
  const grouped = new Map()
  for (const record of records) {
    if (!grouped.has(record.date)) grouped.set(record.date, [])
    grouped.get(record.date).push(record)
  }
  for (let date = from; date <= to; date = shiftDate(date, 1)) {
    const rows = grouped.get(date) ?? []
    result.push({ date, count: rows.length, ...summarize(rows) })
  }
  return result
}

function Metric({ item }) {
  const { icon: Icon, label, value, difference, invert, colour, caption } = item
  return <article className="metric">
    <div className="metric-top"><span className={'metric-icon ' + colour}><Icon size={19} /></span><span>{label}</span></div>
    <strong>{units(value)}</strong>
    <div className="metric-foot">{difference !== undefined && <Delta change={difference} invert={invert} />}<span>{caption}</span></div>
  </article>
}

export function Dashboard({ products, records, navigate }) {
  const [period, setPeriod] = useState(7)
  const end = shiftDate(today(), -1)
  const start = shiftDate(end, 1 - period)
  const current = records.filter(record => record.date >= start && record.date <= end)
  const previous = records.filter(record => record.date < start && record.date >= shiftDate(start, -period))
  const stats = summarize(current)
  const prior = summarize(previous)
  const highest = byProduct(current, products).sort((a, b) => b.leftoverRate - a.leftoverRate).slice(0, 4)
  const metrics = [
    { icon: Package, label: 'Produced', value: stats.produced, difference: stats.produced - prior.produced, colour: 'green', caption: 'vs prior period' },
    { icon: CircleDollarSign, label: 'Sold', value: stats.sold, difference: stats.sold - prior.sold, colour: 'green', caption: 'vs prior period' },
    { icon: Layers3, label: 'Leftover', value: stats.leftover, difference: stats.leftover - prior.leftover, invert: true, colour: 'amber', caption: 'vs prior period' },
    { icon: Recycle, label: 'Discarded', value: stats.wasted, difference: stats.wasted - prior.wasted, invert: true, colour: 'amber', caption: 'vs prior period' }
  ]
  return <>
    <div className="hero">
      <div><div className="hero-kicker"><span /> PRODUCTION PLANNING</div><h2>Plan your next bake.</h2>
        <p>Use sales from matching weekdays to choose how many units to make.</p>
        <Button variant="light" onClick={() => navigate('planner')}>Open production planner <ArrowUpRight size={17} /></Button>
      </div>
      <div className="hero-art" aria-hidden="true"><div className="hero-ring ring-one" /><div className="hero-ring ring-two" /><div className="hero-ring ring-three" /><ChefHat size={122} strokeWidth={0.75} /></div>
    </div>
    <div className="section-heading"><div><h2>At a glance</h2><p>{formatDate(start)} – {formatDate(end)} · Previous complete days</p></div>
      <Form.Select aria-label="Dashboard period" size="sm" value={period} onChange={event => setPeriod(Number(event.target.value))}>
        <option value={7}>Last 7 days</option><option value={14}>Last 14 days</option><option value={30}>Last 30 days</option>
      </Form.Select></div>
    <div className="metrics">{metrics.map(item => <Metric key={item.label} item={item} />)}</div>
    <div className="dashboard-grid">
      <Panel title="Production & sales" detail="Daily units across all bakery products">
        <Trend days={dailyStats(current, start, end)} />
      </Panel>
      <Panel title="Leftover by product" detail="Share of produced units left unsold" action={<span className="small-icon"><TrendingUp size={18} /></span>}>
        {highest.length ? <div className="leftover-list">{highest.map(product => <div key={product.id}>
          <div className="bar-label"><strong>{product.name}</strong><span>{percentage(product.leftoverRate)}</span></div>
          <div className="bar-track"><span style={{ width: product.leftoverRate + '%' }} /></div>
        </div>)}</div> : <Empty title="No product data" />}
        <div className="summary-line"><span>Overall leftover rate</span><strong>{percentage(stats.leftoverRate)}</strong></div>
        <div className="summary-line"><span>Sell-outs</span><strong>{units(stats.soldOut)} <small>({units(stats.earlySellOut)} early)</small></strong></div>
      </Panel>
    </div>
    <Panel title="Recent daily records" action={<Button variant="link" onClick={() => navigate('records')}>View records <ArrowRight size={15} /></Button>}>
      <RecordsTable records={records.slice(0, 5)} products={products} />
    </Panel>
  </>
}
