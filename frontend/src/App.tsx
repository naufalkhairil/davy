import { BrowserRouter, Routes, Route, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import OverviewPage from "./pages/OverviewPage";
import ValidationPage from "./pages/ValidationPage";
import ConnectionsPage from "./pages/ConnectionsPage";
import ReportsPage from "./pages/ReportsPage";
import RunDetailPage from "./pages/RunDetailPage";
import ChatPage from "./pages/ChatPage";
import { chatStatus } from "./lib/api";
import logo from "./assets/logo.png";
import "./index.css";

const NAV = [
  {
    to: "/", label: "Overview", end: true,
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  },
  {
    to: "/validate", label: "Validations",
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>,
  },
  {
    to: "/connections", label: "Connections",
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/></svg>,
  },
  {
    to: "/reports", label: "Reports",
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>,
  },
  {
    to: "/chat", label: "Chat",
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>,
  },
];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  "/": { title: "Overview", subtitle: "Monitor your data quality and validation results" },
  "/validate": { title: "Validations", subtitle: "Run and manage data validation jobs" },
  "/connections": { title: "Connections", subtitle: "Manage database connections" },
  "/reports": { title: "Reports", subtitle: "All saved validation reports" },
  "/chat": { title: "Chat", subtitle: "Ask questions about your data in natural language" },
};

function Layout({ collapsed, setCollapsed, dark, setDark, chatEnabled, chatReason }: {
  collapsed: boolean; setCollapsed: (v: boolean) => void;
  dark: boolean; setDark: (v: boolean) => void;
  chatEnabled: boolean; chatReason: string | null;
}) {
  const location = useLocation();
  const meta = PAGE_META[location.pathname] ?? (
    location.pathname.startsWith("/run/")
      ? { title: "Run Detail", subtitle: "Validation run details" }
      : { title: "Davy", subtitle: "" }
  );

  const nav = chatEnabled ? NAV : NAV.filter(n => n.to !== "/chat");

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--bg)" }}>
      {/* Sidebar */}
      <aside
        className="flex flex-col flex-shrink-0 transition-all duration-200"
        style={{
          width: collapsed ? 56 : 220,
          background: "var(--sidebar)",
          borderRight: "3px solid #000",
        }}
      >
        {/* Logo */}
        <div className="flex items-center gap-2.5 px-3.5 py-5" style={{ minHeight: 64 }}>
          <img src={logo} alt="davy" className="w-8 h-8 flex-shrink-0 object-contain" style={{ borderRadius: 6 }} />
          {!collapsed && (
            <div>
              <div className="font-black text-white text-base leading-none tracking-tight">davy</div>
              <div className="text-xs font-medium" style={{ color: "#9090c0" }}>data validation</div>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 space-y-1">
          {nav.map(({ to, label, icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-2.5 py-2.5 rounded-md text-sm font-bold transition-all ${
                  isActive
                    ? "text-white"
                    : "text-slate-400 hover:text-white hover:bg-white/10"
                }`
              }
              style={({ isActive }) => isActive ? {
                background: "var(--accent)",
                border: "2px solid #fff",
                boxShadow: "2px 2px 0px #fff",
              } : {}}
            >
              <span className="flex-shrink-0">{icon}</span>
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Collapse */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center gap-2 px-3.5 py-4 text-slate-400 hover:text-white text-sm font-bold transition-colors"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4 flex-shrink-0">
            {collapsed ? <polyline points="9 18 15 12 9 6"/> : <polyline points="15 18 9 12 15 6"/>}
          </svg>
          {!collapsed && <span>Collapse</span>}
        </button>
      </aside>

      {/* Main */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Top bar */}
        <header
          className="flex items-center justify-between px-6 flex-shrink-0"
          style={{
            height: 64,
            background: "var(--card)",
            borderBottom: "3px solid var(--border)",
          }}
        >
          <div>
            <h1 className="text-lg font-black" style={{ color: "var(--text)" }}>{meta.title}</h1>
            <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>{meta.subtitle}</p>
          </div>
          {/* Decorative accent dot */}
          <button
            onClick={() => setDark(!dark)}
            className="nb-btn w-9 h-9 rounded-full flex items-center justify-center text-base"
            style={{ background: "var(--card)" }}
            title={dark ? "Light mode" : "Dark mode"}
          >
            {dark ? "☀️" : "🌙"}
          </button>
        </header>

        <main className="flex-1 overflow-auto p-6">
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/validate" element={<ValidationPage />} />
            <Route path="/connections" element={<ConnectionsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/chat" element={<ChatPage enabled={chatEnabled} disabledReason={chatReason} />} />
            <Route path="/run/:id" element={<RunDetailPage />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const [chatEnabled, setChatEnabled] = useState(false);
  const [chatReason, setChatReason] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    chatStatus().then(s => { setChatEnabled(s.enabled); setChatReason(s.reason); }).catch(() => setChatEnabled(false));
  }, []);

  return (
    <BrowserRouter>
      <Layout collapsed={collapsed} setCollapsed={setCollapsed} dark={dark} setDark={setDark} chatEnabled={chatEnabled} chatReason={chatReason} />
    </BrowserRouter>
  );
}
