import { useEffect, useState } from "react";
import { useConnStore } from "../store/connections";
import ConnectionForm from "../components/ConnectionForm";
import type { Connection } from "../lib/types";
import * as api from "../lib/api";

const DB_META: Record<string, { icon: string; color: string; label: string }> = {
  mysql: { icon: "🐬", color: "#3b82f6", label: "MySQL" },
  postgres: { icon: "🐘", color: "#6366f1", label: "PostgreSQL" },
  bigquery: { icon: "☁️", color: "#f59e0b", label: "BigQuery" },
  databricks: { icon: "⚡", color: "#ef4444", label: "Databricks" },
};

function ConnectionCard({ conn, onTest, onEdit, onDelete, testResult }: {
  conn: Connection;
  onTest: () => void;
  onEdit: () => void;
  onDelete: () => void;
  testResult?: { success: boolean; error?: string } | "loading";
}) {
  const meta = DB_META[conn.type] || { icon: "🗄", color: "#64748b", label: conn.type };

  return (
    <div className="nb-card p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center text-xl" style={{ background: `${meta.color}15` }}>
            {meta.icon}
          </div>
          <div>
            <h3 className="font-semibold text-sm" style={{ color: "var(--text)" }}>{conn.name}</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{meta.label}</p>
          </div>
        </div>
        {testResult && testResult !== "loading" && (
          <span className="nb-badge text-xs" style={{
            background: testResult.success ? "var(--success-light)" : "var(--danger-light)",
            color: testResult.success ? "var(--success)" : "var(--danger)",
          }}>
            {testResult.success ? "● Connected" : "● Failed"}
          </span>
        )}
        {testResult === "loading" && (
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Testing…</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
        <div><span className="font-medium">Host:</span> {conn.host || conn.database}{conn.port ? `:${conn.port}` : ""}</div>
        <div><span className="font-medium">Schema:</span> {conn.schema}</div>
      </div>

      <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
        <button onClick={onTest} className="nb-btn px-3 py-1.5 text-xs font-medium rounded-md" style={{ background: "var(--card)", color: "var(--text)" }}>Test</button>
        <button onClick={onEdit} className="nb-btn px-3 py-1.5 text-xs font-medium rounded-md" style={{ background: "var(--card)", color: "var(--text)" }}>Edit</button>
        <button onClick={onDelete} className="nb-btn px-3 py-1.5 text-xs font-medium rounded-md text-white" style={{ background: "var(--danger)" }}>Delete</button>
      </div>
    </div>
  );
}

export default function ConnectionsPage() {
  const { connections, loading, fetch } = useConnStore();
  const [editing, setEditing] = useState<Connection | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; error?: string } | "loading">>({});

  useEffect(() => { fetch(); }, [fetch]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this connection?")) return;
    await api.deleteConnection(id);
    fetch();
  };

  const handleTest = async (id: string) => {
    setTestResults(p => ({ ...p, [id]: "loading" }));
    const res = await api.testConnection(id);
    setTestResults(p => ({ ...p, [id]: res }));
  };

  const handleSaved = () => { setShowForm(false); setEditing(null); fetch(); };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          {connections.length} connection{connections.length !== 1 ? "s" : ""} configured
        </p>
        <button onClick={() => { setEditing(null); setShowForm(true); }}
          className="nb-btn px-4 py-2 text-sm font-medium text-white rounded-lg" style={{ background: "var(--accent)" }}>
          + New Connection
        </button>
      </div>

      {showForm && (
        <div className="nb-card p-6">
          <h2 className="text-sm font-semibold mb-4" style={{ color: "var(--text)" }}>
            {editing ? "Edit Connection" : "New Connection"}
          </h2>
          <ConnectionForm connection={editing} onSaved={handleSaved} onCancel={() => { setShowForm(false); setEditing(null); }} />
        </div>
      )}

      {loading ? (
        <div className="text-center py-10 text-sm" style={{ color: "var(--text-muted)" }}>Loading…</div>
      ) : connections.length === 0 && !showForm ? (
        <div className="nb-card p-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
          No connections yet. Create one to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {connections.map(c => (
            <ConnectionCard
              key={c.id}
              conn={c}
              onTest={() => handleTest(c.id)}
              onEdit={() => { setEditing(c); setShowForm(true); }}
              onDelete={() => handleDelete(c.id)}
              testResult={testResults[c.id]}
            />
          ))}
        </div>
      )}
    </div>
  );
}
