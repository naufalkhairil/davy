import { useState } from 'react'
import Connections from './pages/Connections'
import Validate from './pages/Validate'
import Results from './pages/Results'
import { HomeIcon, DatabaseIcon, PlayIcon, ChartBarIcon, LinkIcon, ChevronLeftIcon } from './components/Icons'

const NAV = [
  { id: 'overview',     label: 'Overview',     Icon: HomeIcon },
  { id: 'validate',     label: 'Validations',  Icon: PlayIcon },
  { id: 'connections',  label: 'Datasets',     Icon: DatabaseIcon },
  { id: 'results',      label: 'Results',      Icon: ChartBarIcon },
  { id: 'integrations', label: 'Integrations', Icon: LinkIcon },
]

export default function App() {
  const [tab, setTab] = useState('validate')
  const [result, setResult] = useState(null)

  const handleResult = (r) => { setResult(r); setTab('results') }

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans">
      {/* Sidebar */}
      <aside className="w-56 bg-[#0f172a] flex flex-col shrink-0">
        {/* Logo */}
        <div className="px-5 py-5 flex items-center gap-2.5">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <CheckIcon />
          </div>
          <div>
            <p className="text-white font-bold text-base leading-none">davy</p>
            <p className="text-slate-400 text-[10px] mt-0.5">data validation</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {NAV.map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer
                ${tab === id
                  ? 'bg-indigo-600 text-white font-medium'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          ))}
        </nav>

        <button className="flex items-center gap-2 px-6 py-4 text-slate-400 hover:text-white text-sm border-t border-slate-800 cursor-pointer">
          <ChevronLeftIcon className="w-4 h-4" /> Collapse
        </button>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-end px-6 gap-4 shrink-0">
          <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold">AD</div>
          <span className="text-sm font-medium text-slate-700">Ananya Das</span>
        </header>

        <main className="flex-1 overflow-auto p-8">
          {tab === 'overview'     && <Overview onNavigate={setTab} />}
          {tab === 'connections'  && <Connections />}
          {tab === 'validate'     && <Validate onResult={handleResult} />}
          {tab === 'results'      && <Results result={result} />}
          {tab === 'integrations' && <Placeholder title="Integrations" />}
        </main>
      </div>
    </div>
  )
}

function CheckIcon() {
  return (
    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function Placeholder({ title }) {
  return (
    <div className="flex items-center justify-center h-64 text-slate-400">
      <p className="text-lg">{title} — coming soon</p>
    </div>
  )
}

function Overview({ onNavigate }) {
  const stats = [
    { label: 'Datasets', value: '—', icon: '🗄️', change: null },
    { label: 'Validations', value: '—', icon: '✅', change: null },
    { label: 'Issues', value: '—', icon: '⚠️', change: null },
    { label: 'Pass Rate', value: '—', icon: '🛡️', change: null },
  ]
  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800">Overview</h1>
      <p className="text-slate-500 text-sm mt-1 mb-6">Monitor your data quality and validation results</p>
      <div className="grid grid-cols-4 gap-4 mb-8">
        {stats.map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center text-xl">{s.icon}</div>
            <div>
              <p className="text-xs text-slate-500 font-medium">{s.label}</p>
              <p className="text-2xl font-bold text-slate-800">{s.value}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-8 flex flex-col items-center justify-center gap-3 text-center">
        <p className="text-slate-500">Run your first validation to see results here</p>
        <button onClick={() => onNavigate('validate')}
          className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors cursor-pointer">
          Run validation
        </button>
      </div>
    </div>
  )
}
