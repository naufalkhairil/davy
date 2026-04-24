import { useState } from "react";
import type { Connection, ConnectionInput } from "../lib/types";
import * as api from "../lib/api";

const DB_TYPES = ["mysql", "postgres", "bigquery", "databricks"] as const;
const empty: ConnectionInput = { name: "", type: "mysql", host: "localhost", port: 3306, database: "", schema_name: "", username: "", password: "", timeout: 120 };

function fromConnection(c: Connection): ConnectionInput {
  return { name: c.name, type: c.type, host: c.host, port: c.port, database: c.database, schema_name: c.schema, username: c.username, password: "", timeout: c.timeout };
}

const inputCls = "border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 w-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 dark:text-gray-100";
const labelCls = "block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5";

export default function ConnectionForm({ connection, onSaved, onCancel }: { connection: Connection | null; onSaved: () => void; onCancel: () => void }) {
  const [form, setForm] = useState<ConnectionInput>(connection ? fromConnection(connection) : empty);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; error?: string } | null>(null);
  const [testing, setTesting] = useState(false);

  const set = (k: keyof ConnectionInput, v: string | number | null) => setForm(f => ({ ...f, [k]: v }));

  const handleTypeChange = (type: string) => {
    const defaults: Partial<ConnectionInput> = type === "bigquery"
      ? { host: "", port: null, username: "", password: "" }
      : type === "databricks" ? { host: "", port: null, password: "" }
      : { host: "localhost", port: type === "mysql" ? 3306 : 5432 };
    setForm(f => ({ ...f, type, ...defaults }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setTestResult(null);
    try {
      if (connection) await api.updateConnection(connection.id, form);
      else await api.createConnection(form);
      onSaved();
    } finally { setSaving(false); }
  };

  const saveAndTest = async () => {
    setTesting(true); setTestResult(null);
    try {
      const saved = connection
        ? await api.updateConnection(connection.id, form)
        : await api.createConnection(form);
      const res = await api.testConnection(saved.id);
      setTestResult(res);
    } finally { setTesting(false); }
  };

  const isMysqlPg = form.type === "mysql" || form.type === "postgres";
  const isBq = form.type === "bigquery";
  const isDb = form.type === "databricks";

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-4 max-w-2xl">
      <div className="col-span-2">
        <label className={labelCls}>Connection Name</label>
        <input className={inputCls} value={form.name} onChange={e => set("name", e.target.value)} required />
      </div>
      <div className="col-span-2">
        <label className={labelCls}>Database Type</label>
        <select className={inputCls} value={form.type} onChange={e => handleTypeChange(e.target.value)}>
          {DB_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {(isMysqlPg || isDb) && (
        <div>
          <label className={labelCls}>Host</label>
          <input className={inputCls} value={form.host} onChange={e => set("host", e.target.value)} required />
        </div>
      )}
      {isMysqlPg && (
        <div>
          <label className={labelCls}>Port</label>
          <input className={inputCls} type="number" value={form.port ?? ""} onChange={e => set("port", e.target.value ? Number(e.target.value) : null)} required />
        </div>
      )}
      <div>
        <label className={labelCls}>{isBq ? "Project ID" : "Database"}</label>
        <input className={inputCls} value={form.database} onChange={e => set("database", e.target.value)} required />
      </div>
      <div>
        <label className={labelCls}>{isBq ? "Dataset" : "Schema"}</label>
        <input className={inputCls} value={form.schema_name} onChange={e => set("schema_name", e.target.value)} required />
      </div>

      {isMysqlPg && (
        <>
          <div>
            <label className={labelCls}>Username</label>
            <input className={inputCls} value={form.username} onChange={e => set("username", e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Password</label>
            <input className={inputCls} type="password" value={form.password} onChange={e => set("password", e.target.value)} />
          </div>
        </>
      )}
      {isDb && (
        <>
          <div>
            <label className={labelCls}>Token</label>
            <input className={inputCls} value={form.username} onChange={e => set("username", e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>HTTP Path</label>
            <input className={inputCls} value={form.http_path ?? ""} onChange={e => set("http_path", e.target.value)} />
          </div>
        </>
      )}
      {isBq && (
        <div className="col-span-2">
          <label className={labelCls}>Service Account JSON</label>
          <label className="flex items-center gap-3 cursor-pointer border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
            <span className="text-sm text-blue-600 font-medium whitespace-nowrap">📂 Choose file</span>
            <span className="text-sm text-gray-500 truncate">
              {form.service_account_json ? "✓ File loaded" : "No file selected"}
            </span>
            <input type="file" accept=".json" className="hidden" onChange={e => {
              const file = e.target.files?.[0];
              if (file) file.text().then(t => set("service_account_json", t));
            }} />
          </label>
        </div>
      )}
      <div>
        <label className={labelCls}>Timeout (s)</label>
        <input className={inputCls} type="number" value={form.timeout} onChange={e => set("timeout", Number(e.target.value))} />
      </div>

      <div className="col-span-2 flex items-center gap-2 pt-2 flex-wrap">
        <button type="submit" disabled={saving || testing} className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
          {saving ? "Saving…" : connection ? "Update" : "Create"}
        </button>
        <button type="button" onClick={saveAndTest} disabled={saving || testing || !form.name} className="border border-gray-200 dark:border-gray-600 text-sm text-gray-600 dark:text-gray-400 px-4 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors">
          {testing ? "Testing…" : "Save & Test"}
        </button>
        <button type="button" onClick={onCancel} className="border border-gray-200 dark:border-gray-600 text-sm text-gray-600 dark:text-gray-400 px-4 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Cancel</button>
        {testResult && (
          <span className={`text-sm font-medium ${testResult.success ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
            {testResult.success ? "✓ Connected" : `✗ ${testResult.error || "Failed"}`}
          </span>
        )}
      </div>
    </form>
  );
}
