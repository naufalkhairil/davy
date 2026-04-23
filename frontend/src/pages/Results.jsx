const STATUS = {
  PASS: { bg: 'bg-green-900/40', text: 'text-green-400', dot: 'bg-green-400' },
  WARN: { bg: 'bg-yellow-900/40', text: 'text-yellow-400', dot: 'bg-yellow-400' },
  FAIL: { bg: 'bg-red-900/40',   text: 'text-red-400',   dot: 'bg-red-400'   },
}

function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.PASS
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  )
}

export default function Results({ result }) {
  if (!result) return (
    <div className="flex flex-col items-center justify-center h-64 text-gray-600">
      <p className="text-lg">No results yet</p>
      <p className="text-sm mt-1">Run a validation to see results here</p>
    </div>
  )

  const allStatuses = result.results.flatMap(r => r.metrics.map(m => m.status))
  const summary = {
    PASS: allStatuses.filter(s => s === 'PASS').length,
    WARN: allStatuses.filter(s => s === 'WARN').length,
    FAIL: allStatuses.filter(s => s === 'FAIL').length,
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Results</h1>
      <p className="text-gray-400 text-sm mb-6">Run ID: <span className="font-mono text-gray-300">{result.run_id}</span> &nbsp;·&nbsp; {result.date}</p>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {Object.entries(summary).map(([status, count]) => {
          const s = STATUS[status]
          return (
            <div key={status} className={`${s.bg} border border-gray-800 rounded-xl p-4`}>
              <p className={`text-3xl font-bold ${s.text}`}>{count}</p>
              <p className="text-sm text-gray-400 mt-1">{status}</p>
            </div>
          )
        })}
      </div>

      {result.errors?.length > 0 && (
        <div className="bg-red-900/20 border border-red-800 rounded-xl p-4 mb-6">
          {result.errors.map(e => (
            <p key={e.table} className="text-red-400 text-sm"><span className="font-semibold">{e.table}:</span> {e.error}</p>
          ))}
        </div>
      )}

      {result.results.map(({ table, metrics }) => (
        <div key={table} className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden mb-6">
          <div className="px-5 py-3 border-b border-gray-800 flex items-center justify-between">
            <h2 className="font-semibold text-white">{table}</h2>
            <div className="flex gap-2">
              {['PASS','WARN','FAIL'].map(s => {
                const count = metrics.filter(m => m.status === s).length
                return count > 0 ? <StatusBadge key={s} status={s} /> : null
              })}
            </div>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800">
                {['Metric','Source','Target','Abs diff','Rel diff','Status'].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metrics.map((m, i) => (
                <tr key={m.metric} className={i % 2 === 0 ? '' : 'bg-gray-800/30'}>
                  <td className="px-5 py-3 font-mono text-xs text-gray-300">{m.metric}</td>
                  <td className="px-5 py-3 text-gray-200">{m.source_val ?? m.source_date_val ?? '—'}</td>
                  <td className="px-5 py-3 text-gray-200">{m.target_val ?? m.target_date_val ?? '—'}</td>
                  <td className="px-5 py-3 text-gray-400">{m.abs_diff ?? '—'}</td>
                  <td className="px-5 py-3 text-gray-400">{m.rel_diff != null ? `${m.rel_diff.toFixed(4)}%` : '—'}</td>
                  <td className="px-5 py-3"><StatusBadge status={m.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
