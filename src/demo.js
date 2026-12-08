import { dailyId, shiftDate, today } from './domain.js'

const key = 'wasteless-bakery-demo-v1'
const definitions = [
  ['butter-croissant', 'Butter Croissant', 'Pastry', 115],
  ['pain-au-chocolat', 'Pain au Chocolat', 'Pastry', 74],
  ['country-sourdough', 'Country Sourdough', 'Bread', 48],
  ['cinnamon-scroll', 'Cinnamon Scroll', 'Pastry', 53],
  ['almond-croissant', 'Almond Croissant', 'Pastry', 48],
  ['banana-bread', 'Banana Bread', 'Cake', 32],
  ['blueberry-muffin', 'Blueberry Muffin', 'Cake', 37]
]

export function sampleData(anchor = today()) {
  const products = definitions.map(([id, name, category]) => ({ id, name, category, archived: false, revision: 1 }))
  const records = []
  for (let daysAgo = 1; daysAgo <= 42; daysAgo += 1) {
    const date = shiftDate(anchor, -daysAgo)
    definitions.forEach(([productId, , , base], index) => {
      const wave = [0, 13, 26, 9, -5, -12, -3][(daysAgo + 2) % 7]
      const produced = base + Math.round(wave / (index < 2 ? 1 : 2)) + ((daysAgo * 3 + index * 7) % 11)
      const unsold = (daysAgo * 7 + index * 5) % 13
      const wasted = Math.floor(unsold * (index % 2 ? 0.55 : 0.35))
      records.push({
        id: dailyId(date, productId), date, productId, produced, sold: produced - unsold, wasted,
        reason: wasted ? 'Unsold' : '', earlySellOut: unsold === 0 && daysAgo % 2 === 1,
        notes: '', revision: 1
      })
    })
  }
  return { products, records, plans: [] }
}

function loadDemo() {
  const text = localStorage.getItem(key)
  if (text) return JSON.parse(text)
  const data = sampleData()
  localStorage.setItem(key, JSON.stringify(data))
  return data
}

export function createDemoStore() {
  const listeners = new Set()
  const publish = () => {
    try {
      const data = loadDemo()
      for (const listener of listeners) listener.next(data, true)
    } catch (error) {
      for (const listener of listeners) listener.fail(error)
    }
  }
  return {
    subscribe(next, fail) {
      const listener = { next, fail }
      listeners.add(listener)
      window.addEventListener('storage', listener.refresh = event => { if (event.key === key) publish() })
      publish()
      return () => {
        listeners.delete(listener)
        window.removeEventListener('storage', listener.refresh)
      }
    },
    async save(collection, id, value, revision) {
      const data = loadDemo()
      const previous = data[collection].find(item => item.id === id)
      if (previous?.revision !== revision) throw new Error('This item changed. Close the form, refresh and try again.')
      if (value && collection !== 'products' && (!previous || collection === 'plans')) {
        const product = data.products.find(item => item.id === value.productId)
        if (!product || product.archived) throw new Error('Choose an active product.')
      }
      const remaining = data[collection].filter(item => item.id !== id)
      data[collection] = value ? [...remaining, { ...value, id, revision: (revision ?? 0) + 1 }] : remaining
      localStorage.setItem(key, JSON.stringify(data))
      publish()
    }
  }
}
