export const categories = ['Pastry', 'Bread', 'Cake', 'Other']
export const wasteReasons = ['Unsold', 'Quality issue', 'Damaged', 'Other']
export const maximumUnits = 1000000
const bakeryCalendar = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit' })
const weekdayLabel = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', weekday: 'long' })
const shortDate = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', day: 'numeric', month: 'short' })
const fullDate = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export function today() {
  const parts = Object.fromEntries(bakeryCalendar.formatToParts(new Date()).map(({ type, value }) => [type, value]))
  return [parts.year, parts.month, parts.day].join('-')
}

function dateObject(date) {
  return new Date(date + 'T00:00:00Z')
}

export function shiftDate(date, days) {
  const shifted = dateObject(date)
  shifted.setUTCDate(shifted.getUTCDate() + days)
  return shifted.toISOString().slice(0, 10)
}

export function validDate(date) {
  return typeof date === 'string' && /^20\d\d-\d\d-\d\d$/.test(date) &&
    Number.isFinite(dateObject(date).valueOf()) && shiftDate(date, 0) === date
}

export const formatDate = (date, full = false) => validDate(date) ? (full ? fullDate : shortDate).format(dateObject(date)) : '—'
export const weekday = date => validDate(date) ? weekdayLabel.format(dateObject(date)) : '—'
export const units = value => new Intl.NumberFormat('en-AU').format(value)
export const percentage = value => new Intl.NumberFormat('en-AU', { maximumFractionDigits: 1 }).format(value) + '%'
export const dailyId = (date, productId) => date + '_' + productId

export function quantity(value, label, upper = maximumUnits) {
  const parsed = typeof value === 'number' || typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > upper) {
    throw new Error(label + ' must be a whole number between 0 and ' + units(upper) + '.')
  }
  return parsed
}

export function productInput(form) {
  const name = form.name.trim()
  if (!name || name.length > 80) throw new Error('Enter a product name of up to 80 characters.')
  if (!categories.includes(form.category)) throw new Error('Choose a product category.')
  return { name, category: form.category, archived: Boolean(form.archived) }
}

export function recordInput(form, currentDate = today()) {
  if (!validDate(form.date) || form.date > currentDate) throw new Error('Enter a valid record date up to today.')
  if (!form.productId) throw new Error('Choose a product.')
  const produced = quantity(form.produced, 'Produced')
  const sold = quantity(form.sold, 'Sold', produced)
  const wasted = quantity(form.wasted === '' ? 0 : form.wasted, 'Discarded', produced - sold)
  const earlySellOut = Boolean(form.earlySellOut)
  if (earlySellOut && (produced === 0 || produced !== sold)) throw new Error('An early sell-out requires all produced units to have sold.')
  const reason = wasted > 0 ? form.reason : ''
  if (wasted > 0 && !wasteReasons.includes(reason)) throw new Error('Choose a reason for discarded products.')
  const notes = form.notes.trim()
  if (notes.length > 240) throw new Error('Keep notes within 240 characters.')
  return { date: form.date, productId: form.productId, produced, sold, wasted, reason, earlySellOut, notes }
}

export const leftover = record => record.produced - record.sold
export const soldOut = record => record.produced > 0 && record.produced === record.sold

export function summarize(records) {
  const stats = { produced: 0, sold: 0, leftover: 0, wasted: 0, soldOut: 0, earlySellOut: 0 }
  for (const record of records) {
    stats.produced += record.produced
    stats.sold += record.sold
    stats.leftover += leftover(record)
    stats.wasted += record.wasted
    stats.soldOut += Number(soldOut(record))
    stats.earlySellOut += Number(record.earlySellOut === true)
  }
  return {
    ...stats,
    leftoverRate: stats.produced ? stats.leftover / stats.produced * 100 : 0,
    wasteRate: stats.produced ? stats.wasted / stats.produced * 100 : 0
  }
}

export function recommend(records, productId, target, margin) {
  const buffer = quantity(margin, 'Safety margin', 100)
  const samples = records.filter(record => record.productId === productId && record.date < target &&
    record.produced > 0 && weekday(record.date) === weekday(target))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
  const total = samples.reduce((sum, record) => sum + record.sold, 0)
  const average = samples.length ? total / samples.length : null
  // Integer arithmetic preserves exact whole-unit results such as 220 × 1.05 = 231.
  const suggested = samples.length ? Math.ceil(total * (100 + buffer) / (samples.length * 100)) : null
  return { samples, average, suggested, sellOuts: samples.filter(soldOut).length }
}

export function planInput(form, recommendation, currentDate = today()) {
  if (!validDate(form.date) || form.date < currentDate) throw new Error('Choose today or a future date for the plan.')
  if (!form.productId) throw new Error('Choose a product.')
  return {
    date: form.date, productId: form.productId,
    margin: quantity(form.margin, 'Safety margin', 100),
    suggested: recommendation.suggested,
    planned: quantity(form.planned, 'Planned quantity', maximumUnits * 2),
    sampleCount: recommendation.samples.length,
    sellOuts: recommendation.sellOuts
  }
}

export function csv(records, products) {
  const names = new Map(products.map(product => [product.id, product.name]))
  const encode = value => {
    let content = String(value ?? '')
    if (typeof value === 'string' && /^(\s*[=+\-@]|[\t\r\n])/.test(content)) content = "'" + content
    return '"' + content.replaceAll('"', '""') + '"'
  }
  const rows = [
    ['Date', 'Product', 'Produced', 'Sold', 'Leftover', 'Discarded', 'Waste reason', 'Sold out', 'Early sell-out', 'Notes'],
    ...records.map(record => [record.date, names.get(record.productId) ?? record.productId, record.produced, record.sold,
      leftover(record), record.wasted, record.reason, soldOut(record) ? 'Yes' : 'No', record.earlySellOut ? 'Yes' : 'No', record.notes])
  ]
  return rows.map(row => row.map(encode).join(',')).join('\r\n') + '\r\n'
}
