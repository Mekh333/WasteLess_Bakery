import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { csv, planInput, productInput, recommend, recordInput, shiftDate, soldOut, summarize, validDate } from '../src/domain.js'
import { sampleData } from '../src/demo.js'

const form = {
  date: '2026-12-07', productId: 'test', produced: '100', sold: '80', wasted: '5',
  reason: 'Unsold', earlySellOut: false, notes: '  note  '
}

test('computes leftovers and weighted rates separately from actual discard', () => {
  const first = recordInput(form, '2026-12-08')
  const second = recordInput({ ...form, produced: '300', sold: '270', wasted: '10' }, '2026-12-08')
  assert.equal(first.notes, 'note')
  assert.deepEqual(summarize([first, second]), {
    produced: 400, sold: 350, leftover: 50, wasted: 15, soldOut: 0, earlySellOut: 0, leftoverRate: 12.5, wasteRate: 3.75
  })
  assert.equal(summarize([]).leftoverRate, 0)
})

test('rejects invalid daily inputs and requires a discard reason', () => {
  for (const change of [
    { produced: '-1' }, { produced: '1.5' }, { produced: '' }, { sold: '101' },
    { wasted: '21' }, { reason: '' }, { date: '2026-12-09' }, { earlySellOut: true }, { productId: '' }
  ]) assert.throws(() => recordInput({ ...form, ...change }, '2026-12-08'))
  assert.equal(recordInput({ ...form, wasted: '' }, '2026-12-08').reason, '')
})

test('flags sell-outs and excludes zero production from that status', () => {
  assert.equal(soldOut({ produced: 0, sold: 0 }), false)
  assert.equal(soldOut({ produced: 100, sold: 100 }), true)
  const record = recordInput({ ...form, sold: '100', wasted: '', earlySellOut: true }, '2026-12-08')
  assert.equal(summarize([record]).earlySellOut, 1)
})

test('matches the pitch worked example and ignores later, wrong weekday and wrong product records', () => {
  const rows = [210, 220, 230, 220].map((sold, index) => ({
    productId: 'test', date: shiftDate('2026-12-07', -7 * index), produced: 250, sold
  }))
  const result = recommend([
    ...rows, { ...rows[0], productId: 'other' }, { ...rows[0], date: '2026-12-08' },
    { ...rows[0], date: '2026-12-14' }, { ...rows[0], date: '2026-11-09', produced: 0, sold: 0 }
  ], 'test', '2026-12-14', 5)
  assert.equal(result.average, 220)
  assert.equal(result.suggested, 231)
  assert.equal(result.samples.length, 4)
})

test('uses eight most recent same-weekday records and rounds up', () => {
  const rows = Array.from({ length: 10 }, (_, index) => ({
    productId: 'test', date: shiftDate('2026-12-14', -7 * (index + 1)), sold: index < 8 ? 81 : 200, produced: index === 0 ? 81 : 250
  }))
  const result = recommend(rows, 'test', '2026-12-14', 10)
  assert.equal(result.samples.length, 8)
  assert.equal(result.suggested, 90)
  assert.equal(result.sellOuts, 1)
  const presentation = recommend([{ ...rows[0], sold: 80 }], 'test', '2026-12-14', 10)
  assert.equal(presentation.suggested, 88)
})

test('supports manual planning and preserves an override', () => {
  const result = recommend([], 'test', '2026-12-14', 10)
  assert.equal(result.suggested, null)
  assert.equal(planInput({ ...form, date: '2026-12-14', margin: '10', planned: '24' }, result, '2026-12-08').planned, 24)
  assert.throws(() => planInput({ ...form, margin: '10', planned: '24' }, result, '2026-12-08'))
  assert.throws(() => recommend([], 'test', '2026-12-14', 101))
})

test('accepts leap days and validates product fields', () => {
  assert.equal(validDate('2024-02-29'), true)
  assert.equal(validDate('2026-02-29'), false)
  assert.equal(validDate('2026-04-31'), false)
  assert.throws(() => productInput({ name: '   ', category: 'Bread' }))
  assert.deepEqual(productInput({ name: ' Roll ', category: 'Bread' }), { name: 'Roll', category: 'Bread', archived: false })
})

test('escapes CSV and formula-shaped strings', () => {
  const entry = recordInput({ ...form, notes: '="example, value"' }, '2026-12-08')
  const content = csv([entry], [{ id: 'test', name: '+Product' }])
  assert.ok(content.includes('"\'+Product"'))
  assert.ok(content.includes('"\'=""example, value"""'))
  assert.ok(content.includes('"20","5"'))
})

test('seeded demo data is valid, unique and limited to prior dates', () => {
  const { products, records } = sampleData('2026-12-08')
  assert.equal(products.length, 7)
  assert.equal(records.length, 294)
  assert.equal(new Set(records.map(record => record.id)).size, records.length)
  records.forEach(record => {
    assert.ok(record.date < '2026-12-08')
    assert.doesNotThrow(() => recordInput(record, '2026-12-08'))
  })
})
