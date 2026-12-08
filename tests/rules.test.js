import { after, before, test } from 'node:test'
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'

let emulator
const path = ['bakeries', 'main']
const product = { name: 'Bread', category: 'Bread', archived: false, revision: 1 }
const record = {
  date: '2026-12-07', productId: 'bread', produced: 100, sold: 80, wasted: 5,
  earlySellOut: false, reason: 'Unsold', notes: '', revision: 1
}
const plan = { date: '2026-12-14', productId: 'bread', margin: 10, suggested: 88, planned: 90, sampleCount: 1, sellOuts: 0, revision: 1 }

before(async () => {
  emulator = await initializeTestEnvironment({
    projectId: 'demo-wasteless',
    firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync('firestore.rules', 'utf8') }
  })
  await emulator.clearFirestore()
  await emulator.withSecurityRulesDisabled(async context => {
    const db = context.firestore()
    await Promise.all([
      setDoc(doc(db, ...path, 'members', 'manager'), { role: 'manager' }),
      setDoc(doc(db, ...path, 'members', 'staff'), { role: 'staff' }),
      setDoc(doc(db, ...path, 'products', 'bread'), product)
    ])
  })
})

after(async () => {
  if (emulator) {
    await emulator.clearFirestore()
    await emulator.cleanup()
  }
})

const account = name => emulator.authenticatedContext(name).firestore()

test('denies public and unassigned accounts access to bakery data', async () => {
  const unauthenticated = emulator.unauthenticatedContext().firestore()
  const outsider = account('outsider')
  await assertFails(getDoc(doc(unauthenticated, ...path, 'products', 'bread')))
  await assertFails(getDocs(collection(outsider, ...path, 'records')))
  await assertSucceeds(getDoc(doc(outsider, ...path, 'members', 'outsider')))
  await assertFails(getDoc(doc(outsider, ...path, 'members', 'manager')))
  await assertFails(setDoc(doc(outsider, ...path, 'members', 'outsider'), { role: 'manager' }))
})

test('permits manager catalogue changes and limits membership grants to staff', async () => {
  const manager = account('manager')
  const staff = account('staff')
  await assertSucceeds(setDoc(doc(manager, ...path, 'products', 'pastry'), { ...product, name: 'Danish', category: 'Pastry' }))
  await assertFails(setDoc(doc(staff, ...path, 'products', 'own'), product))
  await assertFails(getDocs(collection(staff, ...path, 'members')))
  await assertFails(setDoc(doc(staff, ...path, 'members', 'someone'), { role: 'staff' }))
  await assertFails(setDoc(doc(manager, ...path, 'members', 'someone'), { role: 'manager' }))
  await assertSucceeds(setDoc(doc(manager, ...path, 'members', 'someone'), { role: 'staff' }))
  await assertFails(deleteDoc(doc(manager, ...path, 'members', 'manager')))
  await assertSucceeds(deleteDoc(doc(manager, ...path, 'members', 'someone')))
  await assertFails(deleteDoc(doc(manager, ...path, 'products', 'bread')))
})

test('accepts staff records and enforces key, quantities, reasons and revisions', async () => {
  const staff = account('staff')
  const ref = doc(staff, ...path, 'records', '2026-12-07_bread')
  await assertFails(setDoc(doc(staff, ...path, 'records', 'wrong-key'), record))
  await assertFails(setDoc(ref, { ...record, sold: 101 }))
  await assertFails(setDoc(ref, { ...record, wasted: 21 }))
  await assertFails(setDoc(ref, { ...record, earlySellOut: true }))
  await assertFails(setDoc(ref, { ...record, reason: '' }))
  await assertFails(setDoc(ref, { ...record, revisedBy: 'unexpected-field' }))
  await assertSucceeds(setDoc(ref, record))
  await assertFails(setDoc(ref, { ...record, sold: 81 }))
  await assertSucceeds(setDoc(ref, { ...record, sold: 81, revision: 2 }))
  await assertFails(deleteDoc(ref))
  await assertSucceeds(deleteDoc(doc(account('manager'), ...path, 'records', '2026-12-07_bread')))
})

test('preserves archived history while blocking new records for archived products', async () => {
  const manager = account('manager')
  const staff = account('staff')
  const ref = doc(staff, ...path, 'records', '2026-12-08_pastry')
  const previous = { ...record, productId: 'pastry', date: '2026-12-08' }
  await assertSucceeds(setDoc(ref, previous))
  await assertSucceeds(setDoc(doc(manager, ...path, 'products', 'pastry'), { ...product, archived: true, revision: 2 }))
  await assertSucceeds(getDoc(ref))
  await assertSucceeds(setDoc(ref, { ...previous, sold: 82, revision: 2 }))
  await assertFails(setDoc(doc(staff, ...path, 'records', '2026-12-09_pastry'), { ...previous, date: '2026-12-09' }))
})

test('only managers save plans and staff can read the final quantities', async () => {
  const manager = account('manager')
  const staff = account('staff')
  const id = '2026-12-14_bread'
  const ref = doc(manager, ...path, 'plans', id)
  await assertFails(setDoc(doc(staff, ...path, 'plans', id), plan))
  await assertFails(setDoc(ref, { ...plan, sampleCount: 0 }))
  await assertFails(setDoc(ref, { ...plan, sellOuts: 2 }))
  await assertSucceeds(setDoc(ref, plan))
  await assertSucceeds(getDoc(doc(staff, ...path, 'plans', id)))
  await assertSucceeds(deleteDoc(ref))
})
