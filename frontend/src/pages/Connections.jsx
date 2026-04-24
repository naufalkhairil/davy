import { useState, useEffect } from 'react'
import { listConnections, addConnection, deleteConnection } from '../api'
import { TrashIcon } from '../components/Icons'

const CONN_TYPES = ['postgresql', 'mysql', 'databricks', 'bigquery']

const inp = "w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"

function ConfigForm({ type, config, onChange }) {
  const set = (field, val) => onChange({ ...config, [field]: val })

  if (type === 'postgresql') return (
    <div className="grid grid-cols-2 gap-2">
      <input className={inp} placeholder="Host" value={config.host || ''} onChange={e => set('host', e.target.value)} required />
      <input className={inp} placeholder="Port (5432)" type="number" value={config.port || ''} onChange={e => set('port', Number(e.target.value))} required />
      <input className={inp} placeholder="User" value={config.user || ''} onChange={e => set('user', e.target.value)} required />
      <input className={inp} placeholder="Password" type="password" value={config.password || ''} onChange={e => set('password', e.target.value)} required />
      <input className={`${inp} col-span-2`} placeholder="Database" value={config.database || ''} onChange={e => set('database', e.target.value)} required />
    </div>
  )
  if (type === 'mysql') return (
    <div className="grid grid-cols-2 gap-2">
      <input className={inp} placeholder="Host" value={config.host || ''} onChange={e => set('host', e.target.value)} required />
      <input className={inp} placeholder="Port (3306)" type="number" value={config.port || ''} onChange={e => set('port', Number(e.target.value))} required />
      <input className={inp} placeholder="User" value={config.user || ''} onChange={e => set('user', e.target.value)} required />
      <input className={inp} placeholder="Password" type="password" value={config.password || ''} onChange={e => set('password', e.target.value)} required />
      <input className={`${inp} col-span-2`} placeholder="Database" value={config.database || ''} onChange={e => set('database', e.target.value)} required />
    </div>
  )
  if (type === 'databricks') return (
    <div className="space-y-2">
      <input className={inp} placeholder="Host" value={config.host || ''} onChange={e => set('host', e.target.value)} required />
      <input className={inp} placeholder="HTTP Path" value={config.http_path || ''} onChange={e => set('http_path', e.target.value)} required />
      <input className={inp} placeholder="Access Token" type="password" value={config.token || ''} onChange={e => set('token', e.target.value)} required />
    </div>
  )
  if (type === 'bigquery') return (
    <div className="space-y-2">
      <input className={inp} placeholder="Project ID" value={config.project || ''} onChange={e => set('project', e.target.value)} required />
      <input className={inp} placeholder="Dataset" value={config.dataset || ''} onChange={e => set('dataset', e.target.value)} required />
      <div>
        <label className="block text-xs text-slate-500 mb-1">credentials.json</label>
        <input type="file" accept=".json"
          className="w-full text-sm text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 cursor-pointer"
          onChange={e => {
            const file = e.target.files[0]; if (!file) return
            const reader = new FileReader()
            reader.onload = ev => { try { set('credentials_json', JSON.parse(ev.target.result)) } catch { alert('Invalid JSON') } }
            reader.readAsText(file)
          }} required={!config.credentials_json} />
        {config.credentials_json && <p className="text-xs text-green-600 mt-1">✓ credentials.json loaded</p>}
      </div>
    </div>
  )
}

const TYPE_BADGE = { postgresql: 'bg-blue-50 text-blue-700', mysql: 'bg-orange-50 text-orange-700', databricks: 'bg-red-50 text-red-700', bigquery: 'bg-green-50 text-green-700' }

export default function Connections() {
  const [connections, setConnections] = useState([])
  const [form, setForm] = useState({ name: '', type: 'postgresql', config: {} })
  const [error, setError] = useState('')

  const load = () => listConnections().then(setConnections).catch(() => {})
  useEffect(() => { load() }, [])

  const handleAdd = async (e) => {
    e.preventDefault(); setError('')
    try {
      await addConnection({ name: form.name, type: form.type, config: form.config })
      setForm({ name: '', type: 'postgresql', config: {} }); load()
    } catch (err) { setError(err.response?.data?.detail || err.message) }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800">Datasets</h1>
      <p className="text-slate-500 text-sm mt-1 mb-6">Manage database connection registry</p>

      <div className="grid grid-cols-3 gap-6">
        {/* Form */}
        <div className="col-span-1 bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Add connection</h2>
          <form onSubmit={handleAdd} className="space-y-3">
            <input className={inp} placeholder="Connection name" value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
            <select className={inp} value={form.type}
              onChange={e => setForm(f => ({ ...f, type: e.target.value, config: {} }))}>
              {CONN_TYPES.map(t => <option key={t}>{t}</option>)}
            </select>
            <ConfigForm type={form.type} config={form.config}
              onChange={config => setForm(f => ({ ...f, config }))} />
            {error && <p className="text-red-500 text-xs">{error}</p>}
            <button type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium py-2 rounded-lg transition-colors cursor-pointer">
              Add connection
            </button>
          </form>
        </div>

        {/* Table */}
        <div className="col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-700">Connections ({connections.length})</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                {['Name', 'Type', 'Created', ''].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {connections.length === 0 && (
                <tr><td colSpan={4} className="text-center text-slate-400 py-10 text-sm">No connections yet</td></tr>
              )}
              {connections.map(c => (
                <tr key={c.name} className="hover:bg-slate-50 transition-colors">
                  <td className="px-5 py-3 font-medium text-slate-800">{c.name}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TYPE_BADGE[c.type] || 'bg-slate-100 text-slate-600'}`}>{c.type}</span>
                  </td>
                  <td className="px-5 py-3 text-slate-400 text-xs">{new Date(c.created_at).toLocaleString()}</td>
                  <td className="px-5 py-3 text-right">
                    <button onClick={() => deleteConnection(c.name).then(load)}
                      className="text-slate-300 hover:text-red-500 transition-colors cursor-pointer">
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
