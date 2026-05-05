import { useState } from "react";
import * as api from "../lib/api";

export default function SetupPage({ onComplete }: { onComplete: () => void }) {
  const [dsn, setDsn] = useState("postgresql://postgres:password@localhost:5432/davy");
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; error?: string } | null>(null);
  const [error, setError] = useState("");

  const handleTest = async () => {
    setTesting(true); setTestResult(null); setError("");
    try {
      const res = await api.setupTest(dsn);
      setTestResult(res);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Test failed");
    } finally { setTesting(false); }
  };

  const handleSave = async () => {
    setSaving(true); setError("");
    try {
      await api.setupSave(dsn);
      onComplete();
    } catch (e: unknown) {
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || (e instanceof Error ? e.message : "Setup failed"));
    } finally { setSaving(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "var(--bg)" }}>
      <div className="nb-card p-8 w-full max-w-lg">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold">D</div>
          <div>
            <h1 className="text-lg font-bold" style={{ color: "var(--text)" }}>Davy Setup</h1>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>Configure PostgreSQL database for storing data</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>
              PostgreSQL Connection String (DSN)
            </label>
            <input
              className="nb-input font-mono text-xs"
              value={dsn}
              onChange={e => { setDsn(e.target.value); setTestResult(null); }}
              placeholder="postgresql://user:password@host:5432/database"
            />
            <p className="text-xs mt-1.5" style={{ color: "var(--text-light)" }}>
              This database will store your connections, validation history, and chat history.
            </p>
          </div>

          {testResult && (
            <div className="p-3 rounded-lg text-sm" style={{
              background: testResult.success ? "var(--success-light)" : "var(--danger-light)",
              color: testResult.success ? "var(--success)" : "var(--danger)",
            }}>
              {testResult.success ? "✓ Connection successful" : `✗ ${testResult.error || "Connection failed"}`}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg text-sm" style={{ background: "var(--danger-light)", color: "var(--danger)" }}>
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button onClick={handleTest} disabled={testing || !dsn.trim()}
              className="nb-btn px-4 py-2 text-sm font-medium rounded-lg" style={{ background: "var(--card)", color: "var(--text)" }}>
              {testing ? "Testing…" : "Test Connection"}
            </button>
            <button onClick={handleSave} disabled={saving || !dsn.trim()}
              className="nb-btn px-4 py-2 text-sm font-medium text-white rounded-lg" style={{ background: "var(--accent)" }}>
              {saving ? "Setting up…" : "Save & Initialize"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
