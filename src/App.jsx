import { useEffect, useState } from 'react'
import { Alert, Button, Form, Spinner } from 'react-bootstrap'
import { ArrowRight, BarChart3, CalendarDays, ClipboardList, LayoutGrid, LogOut, Package, Plus, Users } from 'lucide-react'
import { Dashboard } from './Dashboard.jsx'
import { Planner } from './Planner.jsx'
import { Products, ProductEditor } from './Products.jsx'
import { Records, RecordEditor } from './Records.jsx'
import { Reports } from './Reports.jsx'
import { Brand, Editor, Empty, Panel } from './shared.jsx'
import { createDemoStore } from './demo.js'
import { errorMessage } from './errors.js'
import { formatDate, today } from './domain.js'

const environment = import.meta.env
const mode = environment.VITE_DATA_MODE || 'demo'
const demo = mode === 'demo'
let services
let startError
try {
  if (!['demo', 'cloud', 'emulator'].includes(mode)) throw new Error('Set VITE_DATA_MODE to demo, cloud or emulator.')
  const firebase = demo ? null : await import('./firebase.js')
  services = demo ? createDemoStore() : firebase.firebaseServices(mode, {
    apiKey: environment.VITE_FIREBASE_API_KEY,
    authDomain: environment.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: environment.VITE_FIREBASE_PROJECT_ID,
    appId: environment.VITE_FIREBASE_APP_ID
  })
} catch (error) {
  startError = error
}

const pages = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid, detail: 'An overview of bakery production, sales and waste.' },
  { id: 'records', label: 'Daily records', icon: ClipboardList, detail: 'Log what you baked, sold and discarded.' },
  { id: 'products', label: 'Products', icon: Package, detail: 'Manage the products you bake and track.' },
  { id: 'reports', label: 'Reports', icon: BarChart3, detail: 'Compare production, sales and waste by date or product.' },
  { id: 'planner', label: 'Production planner', icon: CalendarDays, detail: 'Use sales history to plan production quantities.' },
  { id: 'team', label: 'Team access', icon: Users, detail: 'Grant or remove staff access to this bakery.' }
]

function Gate({ children, className = '' }) {
  return <main className={'gate ' + className}><div className="gate-card"><Brand />{children}</div></main>
}

function Login() {
  const [action, setAction] = useState('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState(null)
  const labels = { signIn: 'Sign in', signUp: 'Create account', resetPassword: 'Send reset email' }
  function changeAction(next) {
    setAction(next)
    setMessage(null)
    setPassword('')
  }
  async function submit(event) {
    event.preventDefault()
    setPending(true)
    setMessage(null)
    try {
      await services[action](email.trim(), password)
      if (action === 'resetPassword') setMessage({ kind: 'success', text: 'If an account exists, Firebase sent a password reset email.' })
    } catch (error) {
      if (action === 'resetPassword' && error.code === 'auth/user-not-found') {
        setMessage({ kind: 'success', text: 'If an account exists, Firebase sent a password reset email.' })
      } else setMessage({ kind: 'danger', text: errorMessage(error) })
    } finally {
      setPending(false)
    }
  }
  return <Gate>
    <h1>{action === 'resetPassword' ? 'Reset your password' : labels[action]}</h1>
    <p>{action === 'signUp' ? 'Your bakery manager can grant access after you register.' :
      action === 'resetPassword' ? 'Enter the email you use for WasteLess Bakery.' : 'Access your bakery workspace.'}</p>
    {message && <Alert variant={message.kind}>{message.text}</Alert>}
    <Form onSubmit={submit}><fieldset disabled={pending} className="form-stack">
      <Form.Group controlId="email"><Form.Label>Email</Form.Label><Form.Control type="email" required autoComplete="email"
        value={email} onChange={event => setEmail(event.target.value)} /></Form.Group>
      {action !== 'resetPassword' && <Form.Group controlId="password"><Form.Label>Password</Form.Label>
        <Form.Control type="password" minLength={action === 'signUp' ? 6 : undefined} required
          autoComplete={action === 'signUp' ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} />
      </Form.Group>}
      <Button type="submit">{pending ? 'Please wait…' : labels[action]} <ArrowRight size={16} /></Button>
      <div className="auth-actions">
        {action === 'signIn' ? <>
          <Button variant="link" onClick={() => changeAction('signUp')}>Create an account</Button>
          <Button variant="link" onClick={() => changeAction('resetPassword')}>Forgot password?</Button>
        </> : <Button variant="link" onClick={() => changeAction('signIn')}>Back to sign in</Button>}
      </div>
    </fieldset></Form>
  </Gate>
}

function Team() {
  const [members, setMembers] = useState([])
  const [memberError, setMemberError] = useState('')
  const [editor, setEditor] = useState(null)
  const [uid, setUid] = useState('')
  useEffect(() => services.watchMembers(setMembers, error => setMemberError(errorMessage(error))), [])
  return <>
    {memberError && <Alert variant="danger">{memberError}</Alert>}
    <Panel title="Bakery members" detail="Staff can record daily counts and view reports and saved plans."
      action={<Button onClick={() => { setUid(''); setEditor({ add: true }) }}><Plus size={17} /> Add staff</Button>}>
      {members.length ? <div className="table-responsive"><table className="data-table">
        <thead><tr><th scope="col">Firebase account ID</th><th scope="col">Role</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
        <tbody>{members.map(person => <tr key={person.id}><th scope="row" className="account-id">{person.id}</th><td>{person.role}</td>
          <td>{person.role === 'staff' && <Button variant="link" className="text-danger" onClick={() => setEditor(person)}>Remove access</Button>}</td>
        </tr>)}</tbody>
      </table></div> : <Empty title="No members to show" />}
    </Panel>
    {editor?.add && <Editor title="Grant staff access" description="Ask the staff member for the account ID shown after they sign in."
      onClose={() => setEditor(null)} onSave={() => services.addStaff(uid.trim())} submit="Grant access">
      <Form.Group controlId="staff-id"><Form.Label>Staff account ID</Form.Label><Form.Control required value={uid} onChange={event => setUid(event.target.value)} /></Form.Group>
    </Editor>}
    {editor?.id && <Editor title="Remove staff access?" description={editor.id} danger submit="Remove access"
      onClose={() => setEditor(null)} onSave={() => services.removeStaff(editor.id)} />}
  </>
}

function CloudSession() {
  const [user, setUser] = useState(undefined)
  const [role, setRole] = useState(undefined)
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => services.watchAuth(next => {
    setUser(next)
    setRole(undefined)
    setMessage('')
    setCopied(false)
  }), [])
  useEffect(() => {
    if (user) return services.watchRole(user.uid, setRole, error => setMessage(errorMessage(error)))
  }, [user])
  async function logout() {
    try {
      await services.signOut()
    } catch (error) {
      setMessage(errorMessage(error))
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(user.uid)
      setCopied(true)
    } catch {
      setMessage('Select the account ID to copy it.')
    }
  }
  if (user === undefined) return <Gate><Spinner size="sm" /> Checking session…</Gate>
  if (!user) return <Login />
  if (role === 'manager' || role === 'staff') return <Workspace key={user.uid} role={role} identity={user.email} onExit={logout} sessionError={message} />
  return <Gate>
    <h1>{role === undefined ? 'Checking access' : 'Waiting for bakery access'}</h1>
    {role !== undefined && <><p>Send this account ID to your bakery manager so they can grant you access.</p>
      <div className="access-id">{user.uid}</div><Button variant="outline-secondary" onClick={copy}>{copied ? 'Copied' : 'Copy account ID'}</Button></>}
    {message && <Alert variant="warning" className="mt-3">{message}</Alert>}
    <Button className="signout-gate" variant="link" onClick={logout}>Sign out</Button>
  </Gate>
}

function getPage() {
  return window.location.hash.slice(1) || 'dashboard'
}

function Workspace({ role, identity, onExit, sessionError }) {
  const [view, setView] = useState(getPage)
  const [data, setData] = useState(null)
  const [online, setOnline] = useState(demo)
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')
  const [editor, setEditor] = useState(null)
  const manager = role === 'manager'
  const links = pages.filter(page => page.id !== 'team' || manager && !demo)
  const current = links.find(page => page.id === view) ?? links[0]
  useEffect(() => {
    const update = () => { setView(getPage()); setEditor(null); setNotice(''); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  useEffect(() => services.subscribe((next, ready) => {
    setData(next)
    setOnline(ready)
    setFailure('')
  }, error => {
    setFailure(errorMessage(error))
    setOnline(false)
  }), [])
  const navigate = page => { window.location.hash = page }
  const products = (data?.products ?? []).slice().sort((a, b) => a.name.localeCompare(b.name))
  const records = (data?.records ?? []).slice().sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
  const plans = (data?.plans ?? []).slice().sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
  const hasProducts = products.some(product => !product.archived)
  const close = () => setEditor(null)
  async function save(collection, id, value, revision, feedback) {
    if (!online) throw new Error('Wait for the connection to Firestore before saving.')
    await services.save(collection, id, value, revision)
    setNotice(feedback)
  }
  const edit = type => item => setEditor({ type, item })
  const { type, item } = editor ?? {}
  const confirmation = {
    archive: item?.archived ? ['Restore product?', 'Restore product', 'The product will be available for new records and plans.'] :
      ['Archive product?', 'Archive product', 'Existing records and plans will keep this product.'],
    deleteRecord: ['Delete daily record?', 'Delete record', 'This record will be removed from the reports and future recommendations.'],
    deletePlan: ['Delete production plan?', 'Delete plan', 'The saved production quantity will be removed.']
  }[type]
  async function confirm() {
    if (type === 'archive') {
      const { name, category, archived } = item
      return save('products', item.id, { name, category, archived: !archived }, item.revision, archived ? 'Product restored.' : 'Product archived.')
    }
    const record = type === 'deleteRecord'
    await save(record ? 'records' : 'plans', item.id, null, item.revision, record ? 'Daily record deleted.' : 'Plan deleted.')
  }
  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={event => {
      event.preventDefault()
      document.getElementById('main-content').focus()
    }}>Skip to content</a>
    <aside className="sidebar">
      <div className="sidebar-top"><Brand />
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Workspace">{links.map(({ id, icon: Icon, label }) =>
          <a key={id} className={id === current.id ? 'active' : ''} aria-current={id === current.id ? 'page' : undefined} href={'#' + id}>
            <Icon size={19} strokeWidth={1.75} /><span>{label}</span>
          </a>)}</nav>
      </div>
      <div className="sidebar-foot"><div className="profile">
        <span className="avatar">{demo ? 'WB' : identity?.slice(0, 2).toUpperCase()}</span>
        <div><strong title={identity}>{demo ? 'Demo bakery' : identity}</strong><small>{manager ? 'Manager' : 'Staff'}</small></div>
        <button className="exit" type="button" onClick={onExit} aria-label={demo ? 'Exit demo' : 'Sign out'}><LogOut size={17} /></button>
      </div></div>
    </aside>
    <main className="workspace" id="main-content" tabIndex={-1}>
      <header className="topbar"><div className="top-date"><CalendarDays size={16} /> {formatDate(today(), true)}</div>
        <div className={'mode-status ' + (online ? 'connected' : '')}><i />{demo ? 'Sample data' : mode === 'emulator' ? 'Firebase emulator' : online ? 'Connected' : 'Connecting to Firebase'}</div>
        <button type="button" className="mobile-exit" onClick={onExit} aria-label={demo ? 'Exit demo' : 'Sign out'}><LogOut size={18} /></button>
      </header>
      <div className="content">
        <div className="page-heading"><div><h1>{current.label}</h1><p>{current.detail}</p></div>
          {['dashboard', 'records'].includes(current.id) && <Button disabled={!hasProducts || !online} onClick={() => edit('record')()}><Plus size={18} /> New record</Button>}
          {current.id === 'products' && manager && <Button disabled={!online} onClick={() => edit('product')()}><Plus size={18} /> Add product</Button>}
        </div>
        {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
        {sessionError && <Alert variant="warning">{sessionError}</Alert>}
        {failure && <Alert variant="danger">{failure} <Button size="sm" variant="outline-danger" onClick={() => location.reload()}>Reload</Button></Alert>}
        {!demo && data && !online && !failure && <Alert variant="warning">Showing previously loaded data. Wait for Firestore to reconnect before saving.</Alert>}
        {!data && !failure && <div className="loading"><Spinner size="sm" /> Loading bakery data…</div>}
        {data && <>
          {!hasProducts && ['dashboard', 'records'].includes(current.id) && <Alert variant="info">{manager ? 'Add an active product to start recording daily counts.' : 'Ask your manager to add a product before you record daily counts.'}</Alert>}
          {current.id === 'dashboard' && <Dashboard records={records} products={products} navigate={navigate} />}
          {current.id === 'records' && <Records records={records} products={products} onEdit={edit('record')} onDelete={manager ? edit('deleteRecord') : null} />}
          {current.id === 'products' && <Products products={products} manager={manager} onEdit={edit('product')} onArchive={edit('archive')} />}
          {current.id === 'reports' && <Reports products={products} records={records} />}
          {current.id === 'planner' && <Planner products={products} records={records} plans={plans} manager={manager} save={save} onDelete={edit('deletePlan')} />}
          {current.id === 'team' && <Team />}
        </>}
        {type === 'record' && <RecordEditor products={products} records={records} record={item} save={save} onClose={close} />}
        {type === 'product' && <ProductEditor product={item} save={save} onClose={close} />}
        {confirmation && <Editor title={confirmation[0]} submit={confirmation[1]} description={confirmation[2]}
          onSave={confirm} onClose={close} danger={type !== 'archive'} />}
      </div>
    </main>
  </div>
}

export function App() {
  const [demoActive, setDemoActive] = useState(() => sessionStorage.getItem('wasteless-exit-demo') !== '1')
  if (startError) return <Gate><h1>Setup required</h1><Alert variant="danger">{errorMessage(startError)}</Alert></Gate>
  if (!demo) return <CloudSession />
  if (demoActive) return <Workspace role="manager" onExit={() => { sessionStorage.setItem('wasteless-exit-demo', '1'); setDemoActive(false) }} />
  return <Gate><h1>WasteLess Bakery</h1><p>Explore the bakery workspace with sample production and sales data.</p>
    <Button onClick={() => { sessionStorage.removeItem('wasteless-exit-demo'); setDemoActive(true) }}>Open demo <ArrowRight size={16} /></Button>
  </Gate>
}
