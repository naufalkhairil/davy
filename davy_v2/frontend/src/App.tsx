import { BrowserRouter, Routes, Route, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import OverviewPage from "./pages/OverviewPage";
import ValidationPage from "./pages/ValidationPage";
import ConnectionsPage from "./pages/ConnectionsPage";
import ReportsPage from "./pages/ReportsPage";
import RunDetailPage from "./pages/RunDetailPage";
import "./index.css";

const NAV = [
  {
    to: "/", label: "Overview", end: true,
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  },
  {
    to: "/validate", label: "Validations",
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>,
  },
  {
    to: "/connections", label: "Connections",
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/></svg>,
  },
  {
    to: "/reports", label: "Reports",
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
  },
];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  "/": { title: "Overview", subtitle: "Monitor your data quality and validation results" },
  "/validate": { title: "Validations", subtitle: "Run and manage data validation jobs" },
  "/connections": { title: "Connections", subtitle: "Manage database connections" },
  "/reports": { title: "Reports", subtitle: "All saved validation reports" },
};

function SunIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>;
}
function MoonIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>;
}

function Layout({ collapsed, setCollapsed, dark, setDark }: {
  collapsed: boolean; setCollapsed: (v: boolean) => void;
  dark: boolean; setDark: (v: boolean) => void;
}) {
  const location = useLocation();
  const meta = PAGE_META[location.pathname] ?? (
    location.pathname.startsWith("/run/")
      ? { title: "Run Detail", subtitle: "Validation run details" }
      : { title: "Davy", subtitle: "" }
  );

  return (
    <div className="flex h-screen bg-gray-100 dark:bg-gray-950 overflow-hidden">
      {/* Sidebar */}
      <aside className="flex flex-col transition-all duration-200 flex-shrink-0" style={{ width: collapsed ? 56 : 216, background: "#0f172a" }}>
        {/* Logo */}
        <div className="flex items-center gap-2.5 px-3.5 py-5" style={{ minHeight: 64 }}>
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-blue-600 text-white flex-shrink-0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4"><path d="M20 6L9 17l-5-5"/></svg>
          </div>
          {!collapsed && (
            <div>
              <div className="text-white font-bold text-base leading-none">davy</div>
              <div className="text-slate-400 text-xs">data validation</div>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 space-y-0.5">
          {NAV.map(({ to, label, icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-2.5 py-2.5 rounded-lg text-sm transition-colors ${isActive ? "bg-blue-700 text-white font-medium" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`
              }
            >
              <span className="flex-shrink-0">{icon}</span>
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Collapse */}
        <button onClick={() => setCollapsed(!collapsed)} className="flex items-center gap-2 px-3.5 py-4 text-slate-400 hover:text-white text-sm transition-colors">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4 flex-shrink-0">
            {collapsed
              ? <polyline points="9 18 15 12 9 6"/>
              : <polyline points="15 18 9 12 15 6"/>}
          </svg>
          {!collapsed && <span>Collapse</span>}
        </button>
      </aside>

      {/* Main */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-6" style={{ height: 64, flexShrink: 0 }}>
          <div>
            <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{meta.title}</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">{meta.subtitle}</p>
          </div>
          <button
            onClick={() => setDark(!dark)}
            className="p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title={dark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {dark ? <SunIcon /> : <MoonIcon />}
          </button>
        </header>

        <main className="flex-1 overflow-auto p-6">
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/validate" element={<ValidationPage />} />
            <Route path="/connections" element={<ConnectionsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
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

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  return (
    <BrowserRouter>
      <Layout collapsed={collapsed} setCollapsed={setCollapsed} dark={dark} setDark={setDark} />
    </BrowserRouter>
  );
}
