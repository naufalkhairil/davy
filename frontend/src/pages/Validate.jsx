import { useState, useEffect } from 'react'
import { runValidate, listConnections } from '../api'
import { PlusIcon, TrashIcon } from '../components/Icons'

const EMPTY_TABLE = { name: '', partition_col: '', pk_col: 'id', amount_col: 'amount', metrics: '' }
const inp = "w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"

function TableEditor({ label, conn, setConn, tables, setTables, connections }) {
  const update = (i, field, val) =>
    setTables(prev => prev.map((t, idx) => idx === i ? { ...t, [field]: val } : t))

  return (
    <div className="flex-1 bg-white rounded-xl border border-slate-200 p-5">
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">{label}</p>
      <select className={`${inp} mb-4`} value={conn} onChange={e => setConn(e.target.value)} required>
        <option value="">Select connection…</option>
        {connections.map(c => <option key={c.name} value={c.name}>{c.name} ({c.type})</option>)}
      </select>

      <p className="text-xs font-medium text-slate-500 mb-2">Tables</p>
      {tables.map((t, i) => (
        <div key={i} className="bg-slate-50 rounded-lg p-3 mb-2 space-y-2 border border-slate-100">
          <div className="grid grid-cols-2 gap-2">
            <input className={inp} placeholder="Table name" value={t.name} onChange={e => update(i, 'name', e.target.value)} required />
            <input className={inp} placeholder="Partition col" value={t.partition_col} onChange={e => update(i, 'partition_col', e.target.value)} required />
            <input className={inp} placeholder="PK col (id)" value={t.pk_col} onChange={e => update(i, 'pk_col', e.target.value)} />
            <input className={inp} placeholder="Amount col (amount)" value={t.amount_col} onChange={e => update(i, 'amount_col', e.target.value)} />
          </div>
          <textarea className={`${inp} font-mono text-xs`} rows={2}
            placeholder='Metrics JSON (optional)'
            value={t.metrics} onChange={e => update(i, 'metrics', e.target.value)} />
          {tables.length > 1 && (
            <button type="button" onClick={() => setTables(p => p.filter((_, idx) => idx !== i))}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-red-500 transition-colors cursor-pointer">
              <TrashIcon className="w-3 h-3" /> Remove
            </button>
          )}
        </div>
      ))}
      <button type="button" onClick={() => setTables(p => [...p, { ...EMPTY_TABLE }])}
        className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-500 font-medium transition-colors cursor-pointer mt-1">
        <PlusIcon className="w-3 h-3" /> Add table
      </button>
    </div>
  )
}

export default function Validate({ onResult }) {
  const [date, setDate] = useState('')
  const [srcConn, setSrcConn] = useState('')
  const [tgtConn, setTgtConn] = useState('')
  const [srcTables, setSrcTables] = useState([{ ...EMPTY_TABLE }])
  const [tgtTables, setTgtTables] = useState([{ ...EMPTY_TABLE }])
  const [connections, setConnections] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { listConnections().then(setConnections).catch(() => {}) }, [])

  const buildSide = (conn, tables) => ({
    connection: conn,
    tables: tables.map(t => ({
      name: t.name, partition_col: t.partition_col,
      pk_col: t.pk_col || 'id', amount_col: t.amount_col || 'amount',
      ...(t.metrics ? { metrics: JSON.parse(t.metrics) } : {}),
    })),
  })

  const handleSubmit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      const result = await runValidate({
        ...(date ? { date } : {}),
        source: buildSide(srcConn, srcTables),
        target: buildSide(tgtConn, tgtTables),
      })
      onResult(result)
    } catch (err) {
      setError(err.response?.data?.detail || err.message)
    } finally { setLoading(false) }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800">Validations</h1>
      <p className="text-slate-500 text-sm mt-1 mb-6">Compare aggregated metrics between two sources</p>

      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-xl border border-slate-200 p-5 mb-4 flex items-center gap-4">
          <label className="text-sm font-medium text-slate-600 whitespace-nowrap">Partition date</label>
          <input type="date" value={date} onChange={e => setDate(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          <span className="text-xs text-slate-400">Leave empty to use today</span>
        </div>

        <div className="flex gap-4 mb-4">
          <TableEditor label="Source" conn={srcConn} setConn={setSrcConn}
            tables={srcTables} setTables={setSrcTables} connections={connections} />
          <TableEditor label="Target" conn={tgtConn} setConn={setTgtConn}
            tables={tgtTables} setTables={setTgtTables} connections={connections} />
        </div>

        {error && <p className="text-red-500 text-sm mb-3">{error}</p>}
        <button type="submit" disabled={loading}
          className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium py-3 rounded-xl transition-colors cursor-pointer text-sm">
          {loading ? 'Running validation…' : 'Run validation'}
        </button>
      </form>
    </div>
  )
}
