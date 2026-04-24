import { useEffect, useState } from "react";
import { useConnStore } from "../store/connections";
import ConnectionForm from "../components/ConnectionForm";
import type { Connection } from "../lib/types";
import * as api from "../lib/api";

const DB_ICON: Record<string, string> = { mysql: "🐬", postgres: "🐘", bigquery: "☁", databricks: "⚡" };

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
        <p className="text-sm text-gray-500 dark:text-gray-400">{connections.length} connection{connections.length !== 1 ? "s" : ""} configured</p>
        <button
          onClick={() => { setEditing(null); setShowForm(true); }}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          <span>+</span> New Connection
        </button>
      </div>

      {showForm && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-4">{editing ? "Edit Connection" : "New Connection"}</h2>
          <ConnectionForm connection={editing} onSaved={handleSaved} onCancel={() => { setShowForm(false); setEditing(null); }} />
        </div>
      )}

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-400">Loading…</div>
        ) : connections.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-400">No connections yet. Create one to get started.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
                {["Name", "Type", "Host / Project", "Schema", "Status", ""].map(h => (
                  <th key={h} className="text-left px-5 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {connections.map(c => {
                const tr = testResults[c.id];
                return (
                  <tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-gray-900 dark:text-gray-100">{c.name}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                        {DB_ICON[c.type] ?? "🗄"} {c.type}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-gray-600 dark:text-gray-400">{c.host || c.database}{c.port ? `:${c.port}` : ""}</td>
                    <td className="px-5 py-3.5 text-gray-600 dark:text-gray-400">{c.schema}</td>
                    <td className="px-5 py-3.5">
                      {tr === "loading" && <span className="text-xs text-gray-400">Testing…</span>}
                      {tr && tr !== "loading" && (
                        <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${tr.success ? "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400"}`}>
                          {tr.success ? "● Connected" : `● ${tr.error || "Failed"}`}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => handleTest(c.id)} className="text-xs text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Test</button>
                        <button onClick={() => { setEditing(c); setShowForm(true); }} className="text-xs text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Edit</button>
                        <button onClick={() => handleDelete(c.id)} className="text-xs text-red-600 border border-red-100 dark:border-red-900 px-3 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">Delete</button>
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
