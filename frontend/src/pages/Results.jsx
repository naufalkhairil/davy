const STATUS = {
  PASS: { pill: 'bg-green-50 text-green-700',  dot: 'bg-green-500',  card: 'bg-green-50 border-green-100' },
  WARN: { pill: 'bg-yellow-50 text-yellow-700', dot: 'bg-yellow-500', card: 'bg-yellow-50 border-yellow-100' },
  FAIL: { pill: 'bg-red-50 text-red-700',       dot: 'bg-red-500',    card: 'bg-red-50 border-red-100' },
}

function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.PASS
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${s.pill}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  )
}

function PassRateBar({ metrics }) {
  const total = metrics.length
  const pass = metrics.filter(m => m.status === 'PASS').length
  const pct = total ? Math.round((pass / total) * 100) : 0
  const color = pct === 100 ? 'bg-green-500' : pct >= 80 ? 'bg-yellow-500' : 'bg-red-500'
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-500 w-10 text-right">{pct}%</span>
    </div>
  )
}

export default function Results({ result }) {
  if (!result) return (
    <div className="flex flex-col items-center justify-center h-64 text-slate-400">
      <p className="text-lg font-medium">No results yet</p>
      <p className="text-sm mt-1">Run a validation to see results here</p>
    </div>
  )

  const allMetrics = result.results.flatMap(r => r.metrics)
  const summary = {
    PASS: allMetrics.filter(m => m.status === 'PASS').length,
    WARN: allMetrics.filter(m => m.status === 'WARN').length,
    FAIL: allMetrics.filter(m => m.status === 'FAIL').length,
  }
  const total = allMetrics.length
  const passRate = total ? ((summary.PASS / total) * 100).toFixed(1) : '—'

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800">Results</h1>
      <p className="text-slate-500 text-sm mt-1 mb-6">
        Run ID: <span className="font-mono text-slate-600">{result.run_id}</span>
        <span className="mx-2 text-slate-300">·</span>{result.date}
      </p>

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Pass Rate', value: `${passRate}%`, icon: '🛡️', sub: `${total} checks` },
          { label: 'Passed',  value: summary.PASS, icon: '✅', sub: 'metrics' },
          { label: 'Warnings', value: summary.WARN, icon: '⚠️', sub: 'metrics' },
          { label: 'Failed',  value: summary.FAIL, icon: '❌', sub: 'metrics' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-slate-50 flex items-center justify-center text-xl">{s.icon}</div>
            <div>
              <p className="text-xs text-slate-500 font-medium">{s.label}</p>
              <p className="text-2xl font-bold text-slate-800">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {result.errors?.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5">
          {result.errors.map(e => (
            <p key={e.table} className="text-red-600 text-sm"><span className="font-semibold">{e.table}:</span> {e.error}</p>
          ))}
        </div>
      )}

      {/* Per-table */}
      {result.results.map(({ table, metrics }) => (
        <div key={table} className="bg-white rounded-xl border border-slate-200 overflow-hidden mb-4">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-semibold text-slate-800 truncate">{table}</span>
              <div className="flex gap-1.5">
                {['PASS','WARN','FAIL'].map(s => {
                  const count = metrics.filter(m => m.status === s).length
                  return count > 0 ? <StatusBadge key={s} status={s} /> : null
                })}
              </div>
            </div>
            <div className="w-40 shrink-0">
              <PassRateBar metrics={metrics} />
            </div>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                {['Metric','Source','Target','Abs diff','Rel diff','Status'].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {metrics.map(m => (
                <tr key={m.metric} className="hover:bg-slate-50 transition-colors">
                  <td className="px-5 py-3 font-mono text-xs text-slate-600">{m.metric}</td>
                  <td className="px-5 py-3 text-slate-700">{m.source_val ?? m.source_date_val ?? '—'}</td>
                  <td className="px-5 py-3 text-slate-700">{m.target_val ?? m.target_date_val ?? '—'}</td>
                  <td className="px-5 py-3 text-slate-500">{m.abs_diff ?? '—'}</td>
                  <td className="px-5 py-3 text-slate-500">{m.rel_diff != null ? `${m.rel_diff.toFixed(4)}%` : '—'}</td>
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
