import { useEffect, useState } from "react";
import { useConnStore } from "../store/connections";
import ConnectionForm from "../components/ConnectionForm";
import type { Connection } from "../lib/types";
import * as api from "../lib/api";

const DB_ICON: Record<string, string> = { mysql: "🐬", postgres: "🐘", bigquery: "☁", databricks: "⚡" };
const DB_COLORS: Record<string, string> = { mysql: "#b45309", postgres: "#4c1d95", bigquery: "#1e40af", databricks: "#991b1b" };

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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold" style={{ color: "var(--text-muted)" }}>
          {connections.length} connection{connections.length !== 1 ? "s" : ""} configured
        </p>
        <button
          onClick={() => { setEditing(null); setShowForm(true); }}
          className="nb-btn px-4 py-2 text-sm text-white rounded-lg"
          style={{ background: "var(--accent)" }}
        >
          + New Connection
        </button>
      </div>

      {showForm && (
        <div className="nb-card p-6">
          <h2 className="text-base font-black mb-4" style={{ color: "var(--text)" }}>
            {editing ? "Edit Connection" : "New Connection"}
          </h2>
          <ConnectionForm connection={editing} onSaved={handleSaved} onCancel={() => { setShowForm(false); setEditing(null); }} />
        </div>
      )}

      <div className="nb-card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center font-bold" style={{ color: "var(--text-muted)" }}>Loading…</div>
        ) : connections.length === 0 ? (
          <div className="p-10 text-center font-bold" style={{ color: "var(--text-muted)" }}>
            No connections yet. Create one to get started.
          </div>
        ) : (
          <table className="w-full nb-table">
            <thead>
              <tr>
                {["Name", "Type", "Host / Project", "Schema", "Status", ""].map(h => <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {connections.map(c => {
                const tr = testResults[c.id];
                return (
                  <tr key={c.id}>
                    <td className="font-black">{c.name}</td>
                    <td>
                      <span
                        className="nb-badge"
                        style={{ background: DB_COLORS[c.type] ?? "#e8e8f5", borderColor: "var(--border)", color: "#fff" }}
                      >
                        {DB_ICON[c.type] ?? "🗄"} {c.type}
                      </span>
                    </td>
                    <td className="font-mono text-xs">{c.host || c.database}{c.port ? `:${c.port}` : ""}</td>
                    <td className="font-mono text-xs">{c.schema}</td>
                    <td>
                      {tr === "loading" && <span className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>Testing…</span>}
                      {tr && tr !== "loading" && (
                        <span className="nb-badge" style={{
                          background: tr.success ? "var(--badge-pass-bg)" : "var(--badge-fail-bg)",
                          color: tr.success ? "var(--badge-pass-text)" : "var(--badge-fail-text)",
                          borderColor: tr.success ? "var(--badge-pass-text)" : "var(--badge-fail-text)",
                        }}>
                          {tr.success ? "● Connected" : `● ${tr.error || "Failed"}`}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => handleTest(c.id)} className="nb-btn text-xs px-3 py-1.5 rounded-md font-bold" style={{ background: "#fff", color: "#1a1a2e" }}>Test</button>
                        <button onClick={() => { setEditing(c); setShowForm(true); }} className="nb-btn text-xs px-3 py-1.5 rounded-md font-bold" style={{ background: "#fff", color: "#1a1a2e" }}>Edit</button>
                        <button onClick={() => handleDelete(c.id)} className="nb-btn text-xs px-3 py-1.5 rounded-md font-bold text-white" style={{ background: "var(--danger)", borderColor: "var(--danger)" }}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
