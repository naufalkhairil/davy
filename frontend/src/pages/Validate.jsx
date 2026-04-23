import { useState, useEffect } from 'react'
import { runValidate, listConnections } from '../api'
import { PlusIcon, TrashIcon } from '../components/Icons'

const EMPTY_TABLE = { name: '', partition_col: '', pk_col: 'id', amount_col: 'amount', metrics: '' }

const input = "w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"

function TableEditor({ label, conn, setConn, tables, setTables, connections }) {
  const update = (i, field, val) =>
    setTables(prev => prev.map((t, idx) => idx === i ? { ...t, [field]: val } : t))

  return (
    <div className="flex-1 bg-gray-900 border border-gray-800 rounded-xl p-5">
      <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">{label}</h3>
      <select className={`${input} mb-4`} value={conn} onChange={e => setConn(e.target.value)} required>
        <option value="">Select connection…</option>
        {connections.map(c => <option key={c.name} value={c.name}>{c.name} ({c.type})</option>)}
      </select>

      <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Tables</p>
      {tables.map((t, i) => (
        <div key={i} className="bg-gray-800 rounded-lg p-4 mb-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input className={input} placeholder="Table name" value={t.name}
              onChange={e => update(i, 'name', e.target.value)} required />
            <input className={input} placeholder="Partition col" value={t.partition_col}
              onChange={e => update(i, 'partition_col', e.target.value)} required />
            <input className={input} placeholder="PK col (id)" value={t.pk_col}
              onChange={e => update(i, 'pk_col', e.target.value)} />
            <input className={input} placeholder="Amount col (amount)" value={t.amount_col}
              onChange={e => update(i, 'amount_col', e.target.value)} />
          </div>
          <textarea className={`${input} font-mono text-xs`} rows={2}
            placeholder='Metrics JSON (optional) — defaults applied if empty'
            value={t.metrics} onChange={e => update(i, 'metrics', e.target.value)} />
          {tables.length > 1 && (
            <button type="button" onClick={() => setTables(p => p.filter((_, idx) => idx !== i))}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-400 transition-colors cursor-pointer">
              <TrashIcon className="w-3 h-3" /> Remove table
            </button>
          )}
        </div>
      ))}
      <button type="button" onClick={() => setTables(p => [...p, { ...EMPTY_TABLE }])}
        className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer">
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
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Validate</h1>
      <p className="text-gray-400 text-sm mb-6">Compare aggregated metrics between two sources</p>

      <form onSubmit={handleSubmit}>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5 flex items-center gap-4">
          <label className="text-sm text-gray-400 whitespace-nowrap">Partition date</label>
          <input type="date" value={date} onChange={e => setDate(e.target.value)}
            className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          <span className="text-xs text-gray-500">Leave empty to use today</span>
        </div>

        <div className="flex gap-5 mb-5">
          <TableEditor label="Source" conn={srcConn} setConn={setSrcConn}
            tables={srcTables} setTables={setSrcTables} connections={connections} />
          <TableEditor label="Target" conn={tgtConn} setConn={setTgtConn}
            tables={tgtTables} setTables={setTgtTables} connections={connections} />
        </div>

        {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

        <button type="submit" disabled={loading}
          className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium py-3 rounded-xl transition-colors cursor-pointer">
          {loading ? 'Running validation…' : 'Run validation'}
        </button>
      </form>
    </div>
  )
}
