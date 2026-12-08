import { initializeApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, doc, getFirestore, onSnapshot, runTransaction
} from 'firebase/firestore'

export function firebaseServices(mode, config) {
  const emulator = mode === 'emulator'
  const options = emulator ? { projectId: 'demo-wasteless', apiKey: 'demo-key', appId: 'demo-app' } : config
  if (Object.values(options).some(value => !value)) {
    throw new Error('Complete the Firebase web configuration in .env.local, then restart the app.')
  }
  const app = initializeApp(options)
  const auth = getAuth(app)
  const db = getFirestore(app)
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
  const scope = ['bakeries', 'main']
  const member = uid => doc(db, ...scope, 'members', uid)
  const readable = ['products', 'records', 'plans']
  let connectionVersion = 0
  window.addEventListener('offline', () => { connectionVersion += 1 })
  const mapSnapshot = snapshot => snapshot.docs.map(item => ({ ...item.data(), id: item.id }))

  return {
    watchAuth: callback => onAuthStateChanged(auth, callback),
    signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
    signUp: (email, password) => createUserWithEmailAndPassword(auth, email, password),
    resetPassword: email => sendPasswordResetEmail(auth, email),
    signOut: () => signOut(auth),
    watchRole(uid, next, fail) {
      return onSnapshot(member(uid), { includeMetadataChanges: true }, snapshot => {
        if (!snapshot.metadata.fromCache) next(snapshot.data()?.role ?? null)
      }, fail)
    },
    watchMembers(next, fail) {
      return onSnapshot(collection(db, ...scope, 'members'), snapshot => next(mapSnapshot(snapshot)), fail)
    },
    async addStaff(uid) {
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new Error('Enter the account ID shown on the staff member’s access screen.')
      if (!navigator.onLine) throw new Error('Reconnect to the internet to update staff access.')
      await runTransaction(db, async transaction => {
        const ref = member(uid)
        const existing = await transaction.get(ref)
        if (existing.exists()) throw new Error('This account already has access.')
        transaction.set(ref, { role: 'staff' })
      })
    },
    async removeStaff(uid) {
      if (!navigator.onLine) throw new Error('Reconnect to the internet to update staff access.')
      await runTransaction(db, async transaction => {
        const ref = member(uid)
        const current = await transaction.get(ref)
        if (current.data()?.role !== 'staff') throw new Error('This account no longer has staff access.')
        transaction.delete(ref)
      })
    },
    subscribe(next, fail) {
      const data = {}
      const status = {}
      const refreshOffline = () => {
        if (Object.keys(data).length === readable.length) next({ ...data }, false)
      }
      window.addEventListener('offline', refreshOffline)
      const stop = readable.map(name => onSnapshot(collection(db, ...scope, name), { includeMetadataChanges: true }, snapshot => {
        data[name] = mapSnapshot(snapshot)
        status[name] = !snapshot.metadata.fromCache
        if (Object.keys(data).length === readable.length) next({ ...data }, navigator.onLine && Object.values(status).every(Boolean))
      }, fail))
      return () => {
        stop.forEach(unsubscribe => unsubscribe())
        window.removeEventListener('offline', refreshOffline)
      }
    },
    async save(name, id, value, revision) {
      if (!navigator.onLine) throw new Error('Reconnect to the internet before saving.')
      const startVersion = connectionVersion
      const ref = doc(db, ...scope, name, id)
      await runTransaction(db, async transaction => {
        const previous = await transaction.get(ref)
        if (previous.data()?.revision !== revision) throw new Error('This item changed. Close the form, refresh and try again.')
        if (value && name !== 'products' && (!previous.exists() || name === 'plans')) {
          const product = await transaction.get(doc(db, ...scope, 'products', value.productId))
          if (!product.exists() || product.data().archived) throw new Error('Choose an active product.')
        }
        if (startVersion !== connectionVersion) throw new Error('The connection changed. Check the latest data and try again.')
        if (value) transaction.set(ref, { ...value, revision: (revision ?? 0) + 1 })
        else transaction.delete(ref)
      })
    }
  }
}
