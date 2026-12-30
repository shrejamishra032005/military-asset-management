import { useEffect, useState } from 'react'
import axios from 'axios'
import { BrowserRouter, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { ArrowLeftRight, BarChart3, Boxes, ChevronDown, CircleGauge, ClipboardList, LogOut, Menu, PackagePlus, ShieldCheck, UserRound, WalletCards, X } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import './App.css'

const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api' })
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

function Login() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('password')
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    try {
      const { data } = await api.post('/auth/login', { username, password })
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
      navigate('/dashboard')
      window.location.reload()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to connect to the API')
    }
  }

  return (
    <main className="login-shell">
      <section className="login-brand">
        <div className="brand-row"><div className="brand-mark"><ShieldCheck size={30} /></div><div><p>Defense Logistics</p><h1>Asset Command</h1></div></div>
        <p className="brand-copy">Enterprise resource visibility and operational accountability.</p>
      </section>
      <section className="login-panel">
        <form className="login-card" onSubmit={handleSubmit}>
          <p className="eyebrow">Secure portal</p><h2>Sign in to Command</h2>
          {error && <div className="alert">{error}</div>}
          <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <button className="primary-button">Sign in</button>
          <div className="demo-accounts"><span>Demo accounts</span>
            <button type="button" onClick={() => { setUsername('admin'); setPassword('password') }}>Admin</button>
            <button type="button" onClick={() => { setUsername('commander'); setPassword('password') }}>Commander</button>
            <button type="button" onClick={() => { setUsername('logistics'); setPassword('password') }}>Logistics</button>
          </div>
        </form>
      </section>
    </main>
  )
}

function Layout({ user, onLogout, children }) {
  const [open, setOpen] = useState(true)
  const links = [
    ['/dashboard', 'Overview', CircleGauge, ['ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER']],
    ['/purchases', 'Purchases', PackagePlus, ['ADMIN', 'LOGISTICS_OFFICER']],
    ['/transfers', 'Transfers', ArrowLeftRight, ['ADMIN', 'LOGISTICS_OFFICER']],
    ['/operations', 'Assignments', ClipboardList, ['ADMIN', 'BASE_COMMANDER']],
    ['/expenditures', 'Expenditures', Boxes, ['ADMIN', 'BASE_COMMANDER']],
  ]
  return (
    <div className="app-shell">
      <aside className={open ? 'sidebar' : 'sidebar collapsed'}>
        <div className="sidebar-head"><div className="brand-mark small"><ShieldCheck size={19} /></div>{open && <strong>Asset Command</strong>}<button className="icon-button" onClick={() => setOpen(!open)}><Menu size={18} /></button></div>
        <nav>{links.filter((item) => item[3].includes(user.role)).map(([to, label, Icon]) => <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}><Icon size={18} /><span>{label}</span></NavLink>)}</nav>
        <button className="logout" onClick={onLogout}><LogOut size={18} /><span>Sign out</span></button>
      </aside>
      <section className="workspace">
        <header className="topbar"><div><p className="eyebrow">Operational dashboard</p><h2>Military Asset Management</h2></div><div className="profile"><div className="avatar"><UserRound size={18} /></div><div><strong>{user.username}</strong><span>{user.role.replaceAll('_', ' ')}</span></div><ChevronDown size={16} /></div></header>
        <main className="content">{children}</main>
      </section>
    </div>
  )
}

function StatCard({ label, value, icon: Icon, tone, onClick }) {
  return <button className={`stat-card ${tone}`} onClick={onClick} type="button"><div className="stat-icon"><Icon size={20} /></div><div><span>{label}</span><strong>{value.toLocaleString()}</strong></div></button>
}

function NetModal({ metrics, onClose }) {
  return <div className="modal-backdrop"><div className="modal"><div className="modal-head"><div><p className="eyebrow">Balance analysis</p><h3>Net movement</h3></div><button className="icon-button" onClick={onClose}><X size={18} /></button></div><div className="movement-row"><span>Purchases</span><strong className="positive">+{metrics.purchases}</strong></div><div className="movement-row"><span>Transfers in</span><strong className="positive">+{metrics.transfersIn}</strong></div><div className="movement-row"><span>Transfers out</span><strong className="negative">-{metrics.transfersOut}</strong></div><div className="movement-total"><span>Net movement</span><strong>{metrics.netMovement}</strong></div></div></div>
}

function Dashboard() {
  const [metrics, setMetrics] = useState(null)
  const [bases, setBases] = useState([])
  const [equipment, setEquipment] = useState([])
  const [baseId, setBaseId] = useState('')
  const [equipmentId, setEquipmentId] = useState('')
  const [modal, setModal] = useState(false)

  useEffect(() => { Promise.all([api.get('/bases'), api.get('/equipment-types')]).then(([b, e]) => { setBases(b.data); setEquipment(e.data) }) }, [])
  useEffect(() => { api.get('/dashboard', { params: { baseId: baseId || undefined, equipmentTypeId: equipmentId || undefined } }).then((r) => setMetrics(r.data)) }, [baseId, equipmentId])

  if (!metrics) return <div className="loading">Loading operational data...</div>
  const chartData = [{ name: 'Opening', value: metrics.openingBalance }, { name: 'Net move.', value: metrics.netMovement }, { name: 'Assigned', value: metrics.assigned }, { name: 'Expended', value: metrics.expended }, { name: 'Closing', value: metrics.closingBalance }]

  return <>
    <div className="page-head"><div><p className="eyebrow">Command overview</p><h1>Asset readiness</h1></div><div className="filters"><select value={baseId} onChange={(e) => setBaseId(e.target.value)}><option value="">All bases</option>{bases.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select><select value={equipmentId} onChange={(e) => setEquipmentId(e.target.value)}><option value="">All equipment</option>{equipment.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div></div>
    <div className="stats-grid"><StatCard label="Opening balance" value={metrics.openingBalance} icon={WalletCards} tone="blue" /><StatCard label="Net movement" value={metrics.netMovement} icon={ArrowLeftRight} tone="green" onClick={() => setModal(true)} /><StatCard label="Assigned" value={metrics.assigned} icon={Boxes} tone="amber" /><StatCard label="Closing balance" value={metrics.closingBalance} icon={BarChart3} tone="navy" /></div>
    <section className="panel chart-panel"><div className="panel-head"><div><p className="eyebrow">Inventory trend</p><h3>Asset position</h3></div></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="value" fill="#1f6f78" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div></section>
    {modal && <NetModal metrics={metrics} onClose={() => setModal(false)} />}
  </>
}

function DataPage({ type }) {
  const [rows, setRows] = useState([])
  const [bases, setBases] = useState([])
  const [equipment, setEquipment] = useState([])
  const [form, setForm] = useState({})
  const [message, setMessage] = useState('')

  useEffect(() => { Promise.all([api.get(`/${type}`), api.get('/bases'), api.get('/equipment-types')]).then(([r, b, e]) => { setRows(r.data); setBases(b.data); setEquipment(e.data) }) }, [type])
  async function submit(e) {
    e.preventDefault()
    try {
      await api.post(`/${type}`, { ...form, quantity: Number(form.quantity), baseId: Number(form.baseId), equipmentTypeId: Number(form.equipmentTypeId) })
      setMessage('Record created successfully')
      setForm({})
      setRows((await api.get(`/${type}`)).data)
    } catch (err) { setMessage(err.response?.data?.message || 'Unable to create record') }
  }
  const title = type[0].toUpperCase() + type.slice(1)
  return <>
    <div className="page-head"><div><p className="eyebrow">Operational record</p><h1>{title}</h1></div></div>{message && <div className="notice">{message}</div>}
    <div className="two-column"><section className="panel form-panel"><h3>Create record</h3><form onSubmit={submit}>
      {type === 'transfers' ? <label>Destination base<select value={form.destinationBaseId || ''} onChange={(e) => setForm({ ...form, destinationBaseId: e.target.value })} required><option value="">Select base</option>{bases.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label> : <label>Base<select value={form.baseId || ''} onChange={(e) => setForm({ ...form, baseId: e.target.value })} required><option value="">Select base</option>{bases.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
      <label>Equipment<select value={form.equipmentTypeId || ''} onChange={(e) => setForm({ ...form, equipmentTypeId: e.target.value })} required><option value="">Select equipment</option>{equipment.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label>Quantity<input type="number" min="1" value={form.quantity || ''} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required /></label>
      {type === 'assignments' && <><label>Personnel<input value={form.personnel || ''} onChange={(e) => setForm({ ...form, personnel: e.target.value })} required /></label><label>Purpose<input value={form.purpose || ''} onChange={(e) => setForm({ ...form, purpose: e.target.value })} /></label></>}
      {type === 'expenditures' && <label>Reason<input value={form.reason || ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} required /></label>}
      <button className="primary-button">Submit record</button>
    </form></section><section className="panel table-panel"><h3>Recent history</h3><div className="table-wrap"><table><thead><tr>{type === 'transfers' ? <><th>Source</th><th>Destination</th><th>Quantity</th><th>Status</th></> : <><th>ID</th><th>Equipment</th><th>Quantity</th><th>Recorded</th></>}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}>{type === 'transfers' ? <><td>Base #{row.sourceBaseId}</td><td>Base #{row.destinationBaseId}</td><td>{row.quantity}</td><td><span className="status">{row.status}</span></td></> : <><td>#{row.id}</td><td>Type #{row.equipmentTypeId}</td><td>{row.quantity}</td><td>{new Date(row.createdAt || row.timestamp).toLocaleDateString()}</td></>}</tr>)}</tbody></table></div></section></div>
  </>
}

function App() {
  const [user] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  function logout() { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.href = '/login' }
  return <BrowserRouter><Routes><Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} /><Route path="/*" element={!user ? <Navigate to="/login" replace /> : <Layout user={user} onLogout={logout}><Routes><Route path="/dashboard" element={<Dashboard />} /><Route path="/purchases" element={<DataPage type="purchases" />} /><Route path="/transfers" element={<DataPage type="transfers" />} /><Route path="/operations" element={<DataPage type="assignments" />} /><Route path="/expenditures" element={<DataPage type="expenditures" />} /><Route path="*" element={<Navigate to="/dashboard" replace />} /></Routes></Layout>} /></Routes></BrowserRouter>
}
export default App
