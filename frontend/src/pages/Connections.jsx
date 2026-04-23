import { useState, useEffect } from 'react'
import { listConnections, addConnection, deleteConnection } from '../api'
import { TrashIcon } from '../components/Icons'

const CONN_TYPES = ['postgresql', 'mysql', 'databricks', 'bigquery']
const CONFIG_PLACEHOLDERS = {
  postgresql:  '{"dsn":"postgresql://user:pass@host:5432/db"}',
  mysql:       '{"host":"localhost","port":3306,"user":"","password":"","database":""}',
  databricks:  '{"host":"","http_path":"","token":""}',
  bigquery:    '{"project":"","dataset":"","credentials_json":{}}',
}

const input = "w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"

export default function Connections() {
  const [connections, setConnections] = useState([])
  const [form, setForm] = useState({ name: '', type: 'postgresql', config: CONFIG_PLACEHOLDERS.postgresql })
  const [error, setError] = useState('')

  const load = () => listConnections().then(setConnections).catch(() => {})
  useEffect(() => { load() }, [])

  const handleTypeChange = (type) =>
    setForm(f => ({ ...f, type, config: CONFIG_PLACEHOLDERS[type] }))

  const handleAdd = async (e) => {
    e.preventDefault(); setError('')
    try {
      await addConnection({ name: form.name, type: form.type, config: JSON.parse(form.config) })
      setForm({ name: '', type: 'postgresql', config: CONFIG_PLACEHOLDERS.postgresql })
      load()
    } catch (err) {
      setError(err.response?.data?.detail || err.message)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Connections</h1>
      <p className="text-gray-400 text-sm mb-6">Manage database connection registry</p>

      {/* Add form */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-8">
        <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4">Add connection</h2>
        <form onSubmit={handleAdd} className="grid grid-cols-2 gap-4">
          <input className={input} placeholder="Connection name" value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          <select className={input} value={form.type} onChange={e => handleTypeChange(e.target.value)}>
            {CONN_TYPES.map(t => <option key={t}>{t}</option>)}
          </select>
          <textarea className={`${input} col-span-2 font-mono text-xs`} rows={3}
            placeholder="Config JSON" value={form.config}
            onChange={e => setForm(f => ({ ...f, config: e.target.value }))} required />
          {error && <p className="col-span-2 text-red-400 text-sm">{error}</p>}
          <button type="submit"
            className="col-span-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium py-2 rounded-lg transition-colors cursor-pointer">
            Add connection
          </button>
        </form>
      </div>

      {/* Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800">
              {['Name', 'Type', 'Created', ''].map(h => (
                <th key={h} className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wider px-5 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {connections.length === 0 && (
              <tr><td colSpan={4} className="text-center text-gray-500 py-8">No connections yet</td></tr>
            )}
            {connections.map((c, i) => (
              <tr key={c.name} className={i % 2 === 0 ? 'bg-gray-900' : 'bg-gray-800/40'}>
                <td className="px-5 py-3 font-medium text-white">{c.name}</td>
                <td className="px-5 py-3">
                  <span className="bg-indigo-900/50 text-indigo-300 text-xs px-2 py-0.5 rounded-full">{c.type}</span>
                </td>
                <td className="px-5 py-3 text-gray-400">{new Date(c.created_at).toLocaleString()}</td>
                <td className="px-5 py-3 text-right">
                  <button onClick={() => deleteConnection(c.name).then(load)}
                    className="text-gray-500 hover:text-red-400 transition-colors cursor-pointer">
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
