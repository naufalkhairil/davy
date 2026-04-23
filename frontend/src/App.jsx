import { useState } from 'react'
import Connections from './pages/Connections'
import Validate from './pages/Validate'
import Results from './pages/Results'
import { DatabaseIcon, PlayIcon, ChartBarIcon } from './components/Icons'

const TABS = [
  { id: 'connections', label: 'Connections', Icon: DatabaseIcon },
  { id: 'validate',    label: 'Validate',    Icon: PlayIcon },
  { id: 'results',     label: 'Results',     Icon: ChartBarIcon },
]

export default function App() {
  const [tab, setTab] = useState('validate')
  const [result, setResult] = useState(null)

  const handleResult = (r) => { setResult(r); setTab('results') }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex">
      {/* Sidebar */}
      <aside className="w-56 bg-gray-900 border-r border-gray-800 flex flex-col">
        <div className="px-6 py-5 border-b border-gray-800">
          <span className="text-xl font-bold tracking-tight text-white">⚡ Davy</span>
          <p className="text-xs text-gray-500 mt-0.5">Data Validation</p>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer
                ${tab === id
                  ? 'bg-indigo-600 text-white'
                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'}`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto">
        <div className="max-w-5xl mx-auto px-8 py-8">
          {tab === 'connections' && <Connections />}
          {tab === 'validate'    && <Validate onResult={handleResult} />}
          {tab === 'results'     && <Results result={result} />}
        </div>
      </main>
    </div>
  )
}
