import { BrowserRouter, Routes, Route, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import OverviewPage from "./pages/OverviewPage";
import ValidationPage from "./pages/ValidationPage";
import ConnectionsPage from "./pages/ConnectionsPage";
import ReportsPage from "./pages/ReportsPage";
import RunDetailPage from "./pages/RunDetailPage";
import ChatPage from "./pages/ChatPage";
import SetupPage from "./pages/SetupPage";
import { chatStatus, setupStatus } from "./lib/api";
import "./index.css";

const NAV = [
  { to: "/", label: "Overview", end: true, icon: "📊" },
  { to: "/validate", label: "Validations", icon: "✓" },
  { to: "/connections", label: "Connections", icon: "⚡" },
  { to: "/reports", label: "Reports", icon: "📄" },
  { to: "/chat", label: "Chat", icon: "💬" },
];

function Layout({ dark, setDark, chatEnabled }: {
  dark: boolean; setDark: (v: boolean) => void;
  chatEnabled: boolean;
}) {
  const location = useLocation();
  const nav = chatEnabled ? NAV : NAV.filter(n => n.to !== "/chat");
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--bg)" }}>
      <aside
        className="flex flex-col flex-shrink-0 transition-all duration-200 overflow-hidden"
        style={{ width: collapsed ? 0 : 220, background: "var(--sidebar)" }}
      >
        <div className="flex items-center gap-2.5 px-5 py-6 flex-shrink-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">D</div>
          <div className="overflow-hidden">
            <div className="font-bold text-white text-sm leading-none whitespace-nowrap">Davy</div>
            <div className="text-xs text-indigo-300 mt-0.5 whitespace-nowrap">Data Validation</div>
          </div>
        </div>

        <nav className="flex-1 px-3 space-y-0.5 overflow-hidden">
          {nav.map(({ to, label, icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                  isActive ? "text-white bg-indigo-600" : "text-indigo-200 hover:text-white hover:bg-white/5"
                }`
              }
            >
              <span className="text-base w-5 text-center flex-shrink-0">{icon}</span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="px-3 pb-4 flex-shrink-0">
          <button
            onClick={() => setDark(!dark)}
            className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm text-indigo-300 hover:text-white hover:bg-white/5 transition-all whitespace-nowrap"
          >
            <span>{dark ? "☀️" : "🌙"}</span>
            <span>{dark ? "Light Mode" : "Dark Mode"}</span>
          </button>
        </div>
      </aside>

      <div className="flex flex-col flex-1 overflow-hidden">
        <header className="flex items-center gap-3 px-4 h-16 flex-shrink-0 border-b" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <button
            onClick={() => setCollapsed(c => !c)}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-all hover:bg-gray-100 dark:hover:bg-white/5 flex-shrink-0"
            style={{ color: "var(--text-muted)" }}
            title={collapsed ? "Show sidebar" : "Hide sidebar"}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <h1 className="text-lg font-semibold" style={{ color: "var(--text)" }}>
            {location.pathname === "/" ? "Overview" :
             location.pathname === "/validate" ? "Validations" :
             location.pathname === "/connections" ? "Connections" :
             location.pathname === "/reports" ? "Reports" :
             location.pathname === "/chat" ? "Chat" :
             location.pathname.startsWith("/run/") ? "Run Detail" : "Davy"}
          </h1>
        </header>

        <main className="flex-1 overflow-auto p-8">
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/validate" element={<ValidationPage />} />
            <Route path="/connections" element={<ConnectionsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/chat" element={<ChatPage enabled={chatEnabled} />} />
            <Route path="/run/:id" element={<RunDetailPage />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [dark, setDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const [chatEnabled, setChatEnabled] = useState(false);
  const [dbConfigured, setDbConfigured] = useState<boolean | null>(null); // null = loading

  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);

  useEffect(() => {
    setupStatus()
      .then(s => setDbConfigured(s.configured))
      .catch(() => setDbConfigured(false));
  }, []);

  useEffect(() => {
    if (dbConfigured) {
      chatStatus().then(s => setChatEnabled(s.enabled)).catch(() => setChatEnabled(false));
    }
  }, [dbConfigured]);

  // Loading state
  if (dbConfigured === null) {
    return <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg)" }}>
      <p className="text-sm" style={{ color: "var(--text-muted)" }}>Loading…</p>
    </div>;
  }

  // Setup required
  if (!dbConfigured) {
    return <SetupPage onComplete={() => setDbConfigured(true)} />;
  }

  return (
    <BrowserRouter>
      <Layout dark={dark} setDark={setDark} chatEnabled={chatEnabled} />
    </BrowserRouter>
  );
}
