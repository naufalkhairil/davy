import { useEffect, useState } from "react";
import { useConnStore } from "../store/connections";
import { useHistoryStore } from "../store/validationHistory";
import type { TablePair, ValidationResult, SchemaColumn } from "../lib/types";
import * as api from "../lib/api";
import SchemaPreview from "../components/SchemaPreview";
import ValidationResults from "../components/ValidationResults";

interface PairRow {
  src_table: string; tgt_table: string;
  pk_col: string; tgt_pk_col: string;
  numeric_col: string; tgt_numeric_col: string;
  date_col: string; tgt_date_col: string;
  date_start: string; date_end: string;
}

const emptyPair = (): PairRow => ({
  src_table: "", tgt_table: "",
  pk_col: "", tgt_pk_col: "",
  numeric_col: "", tgt_numeric_col: "",
  date_col: "", tgt_date_col: "",
  date_start: "", date_end: "",
});

const labelCls = "block text-xs font-black uppercase tracking-wide mb-1";

export default function ValidationPage() {
  const { connections, fetch } = useConnStore();
  const { addRun } = useHistoryStore();
  const [srcId, setSrcId] = useState("");
  const [tgtId, setTgtId] = useState("");
  const [srcTables, setSrcTables] = useState<string[]>([]);
  const [tgtTables, setTgtTables] = useState<string[]>([]);
  const [pairs, setPairs] = useState<PairRow[]>([emptyPair()]);
  const [tgtOverrides, setTgtOverrides] = useState<Record<number, { pk: boolean; numeric: boolean; date: boolean }>>({});
  const [results, setResults] = useState<ValidationResult[] | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [schemaCache, setSchemaCache] = useState<Record<string, SchemaColumn[]>>({});
  const [openSchema, setOpenSchema] = useState<string | null>(null);
  const [loadingTables, setLoadingTables] = useState<{ src: boolean; tgt: boolean }>({ src: false, tgt: false });
  const [schemaLoading, setSchemaLoading] = useState<Record<string, boolean>>({});
  const [schemaFailed, setSchemaFailed] = useState<Record<string, boolean>>({});

  useEffect(() => { fetch(); }, [fetch]);

  const loadTables = async (connId: string, side: "src" | "tgt") => {
    if (!connId) { side === "src" ? setSrcTables([]) : setTgtTables([]); return; }
    setLoadingTables(p => ({ ...p, [side]: true }));
    try {
      const tables = await api.listTables(connId);
      side === "src" ? setSrcTables(tables) : setTgtTables(tables);
    } finally { setLoadingTables(p => ({ ...p, [side]: false })); }
  };

  const handleSrcConn = (id: string) => { setSrcId(id); loadTables(id, "src"); };
  const handleTgtConn = (id: string) => { setTgtId(id); loadTables(id, "tgt"); };

  const updatePair = (i: number, k: keyof PairRow, v: string) =>
    setPairs(p => p.map((r, j) => j === i ? { ...r, [k]: v } : r));

  const fetchSchemaKey = async (connId: string, table: string) => {
    const key = `${connId}:${table}`;
    if (schemaCache[key] || schemaLoading[key]) return;
    setSchemaLoading(p => ({ ...p, [key]: true }));
    setSchemaFailed(p => ({ ...p, [key]: false }));
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 8000));
    try {
      const schema = await Promise.race([api.fetchSchema(connId, table), timeout]);
      setSchemaCache(p => ({ ...p, [key]: schema }));
    } catch {
      setSchemaFailed(p => ({ ...p, [key]: true }));
    } finally {
      setSchemaLoading(p => ({ ...p, [key]: false }));
    }
  };

  const handleTableSelect = (i: number, side: "src" | "tgt", table: string) => {
    updatePair(i, side === "src" ? "src_table" : "tgt_table", table);
    if (!table) return;
    fetchSchemaKey(side === "src" ? srcId : tgtId, table);
  };

  const addPair = () => setPairs(p => [...p, emptyPair()]);
  const removePair = (i: number) => setPairs(p => p.filter((_, j) => j !== i));

  const toggleOverride = (i: number, field: "pk" | "numeric" | "date") => {
    setTgtOverrides(prev => {
      const cur = prev[i] ?? { pk: false, numeric: false, date: false };
      const next = { ...cur, [field]: !cur[field] };
      if (!next[field]) updatePair(i, field === "pk" ? "tgt_pk_col" : field === "numeric" ? "tgt_numeric_col" : "tgt_date_col", "");
      return { ...prev, [i]: next };
    });
  };

  const fetchSchemaFor = async (connId: string, table: string) => {
    const key = `${connId}:${table}`;
    if (schemaCache[key]) { setOpenSchema(openSchema === key ? null : key); return; }
    await fetchSchemaKey(connId, table);
    setOpenSchema(key);
  };

  const runAll = async () => {
    setRunning(true); setResults(null); setProgress(0); setError(null);
    let p = 0;
    const interval = setInterval(() => {
      p = Math.min(p + Math.random() * 8, 85);
      setProgress(p);
    }, 400);
    try {
      const payload: TablePair[] = pairs.map(p => ({
        src_conn_id: srcId, tgt_conn_id: tgtId,
        src_table: p.src_table, tgt_table: p.tgt_table,
        pk_col: p.pk_col, tgt_pk_col: p.tgt_pk_col || undefined,
        numeric_col: p.numeric_col, tgt_numeric_col: p.tgt_numeric_col || undefined,
        ...(p.date_col ? { date_col: p.date_col, tgt_date_col: p.tgt_date_col || undefined, date_start: p.date_start || undefined, date_end: p.date_end || undefined } : {}),
      }));
      const res = await api.runValidation(payload);
      clearInterval(interval);
      setProgress(100);
      setTimeout(() => { setResults(res); addRun(res); setRunning(false); setProgress(0); }, 400);
    } catch (e: unknown) {
      clearInterval(interval);
      setProgress(0);
      setRunning(false);
      const detail = (e as { response?: { data?: { detail?: string } }; message?: string })?.response?.data?.detail ?? (e as Error)?.message ?? "Unknown error";
      setError(String(detail));
    }
  };

  const canRun = srcId && tgtId && pairs.length > 0 && pairs.every(p => p.src_table && p.tgt_table && p.pk_col && p.numeric_col);

  return (
    <div className="space-y-6">
      {/* Step 1 */}
      <div className="nb-card p-6">
        <h2 className="text-xs font-black uppercase tracking-widest mb-4 pb-2" style={{ color: "var(--text-muted)", borderBottom: "2px solid var(--border)" }}>
          1 — Select Connections
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls} style={{ color: "var(--text-muted)" }}>Source Connection</label>
            <select className="nb-input" value={srcId} onChange={e => handleSrcConn(e.target.value)}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} style={{ color: "var(--text-muted)" }}>Target Connection</label>
            <select className="nb-input" value={tgtId} onChange={e => handleTgtConn(e.target.value)}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Step 2 */}
      {srcId && tgtId && (
        <div className="nb-card p-6">
          <div className="flex items-center justify-between mb-4 pb-2" style={{ borderBottom: "2px solid var(--border)" }}>
            <h2 className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
              2 — Configure Table Pairs
            </h2>
            <button onClick={addPair} className="nb-btn text-xs px-3 py-1.5 rounded-md font-black" style={{ background: "var(--pastel-purple)", color: "var(--text)" }}>
              + Add Pair
            </button>
          </div>

          <div className="space-y-4">
            {pairs.map((p, i) => {
              const ov = tgtOverrides[i] ?? { pk: false, numeric: false, date: false };
              const srcSchemaKey = `${srcId}:${p.src_table}`;
              const tgtSchemaKey = `${tgtId}:${p.tgt_table}`;
              return (
                <div key={i} className="nb-pair p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--accent)" }}>Pair {i + 1}</span>
                    {pairs.length > 1 && (
                      <button onClick={() => removePair(i)} className="nb-btn text-xs px-2 py-1 rounded font-black text-white" style={{ background: "var(--danger)", borderColor: "var(--danger)" }}>Remove</button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls} style={{ color: "var(--text-muted)" }}>Source Table</label>
                      <select className="nb-input" value={p.src_table} onChange={e => handleTableSelect(i, "src", e.target.value)}>
                        <option value="">{loadingTables.src ? "Loading…" : "Select table…"}</option>
                        {srcTables.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      {p.src_table && (
                        <button onClick={() => fetchSchemaFor(srcId, p.src_table)} className="text-xs font-bold mt-1" style={{ color: "var(--accent)" }}>
                          {openSchema === srcSchemaKey ? "▲ Hide schema" : "▼ View schema"}
                        </button>
                      )}
                      {openSchema === srcSchemaKey && schemaCache[srcSchemaKey] && (
                        <div className="mt-1 nb-card-sm p-2" style={{ background: "var(--card)" }}>
                          <SchemaPreview columns={schemaCache[srcSchemaKey]} />
                        </div>
                      )}
                    </div>
                    <div>
                      <label className={labelCls} style={{ color: "var(--text-muted)" }}>Target Table</label>
                      <select className="nb-input" value={p.tgt_table} onChange={e => handleTableSelect(i, "tgt", e.target.value)}>
                        <option value="">{loadingTables.tgt ? "Loading…" : "Select table…"}</option>
                        {tgtTables.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      {p.tgt_table && (
                        <button onClick={() => fetchSchemaFor(tgtId, p.tgt_table)} className="text-xs font-bold mt-1" style={{ color: "var(--accent)" }}>
                          {openSchema === tgtSchemaKey ? "▲ Hide schema" : "▼ View schema"}
                        </button>
                      )}
                      {openSchema === tgtSchemaKey && schemaCache[tgtSchemaKey] && (
                        <div className="mt-1 nb-card-sm p-2" style={{ background: "var(--card)" }}>
                          <SchemaPreview columns={schemaCache[tgtSchemaKey]} />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PK */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls} style={{ color: "var(--text-muted)" }}>PK Column</label>
                      <ColSelect value={p.pk_col} onChange={v => updatePair(i, "pk_col", v)} cols={schemaCache[srcSchemaKey]} loading={schemaLoading[srcSchemaKey]} failed={schemaFailed[srcSchemaKey]} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <label className="text-xs font-black uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Target PK</label>
                        <OverrideToggle active={ov.pk} onClick={() => toggleOverride(i, "pk")} />
                      </div>
                      {ov.pk && <ColSelect value={p.tgt_pk_col} onChange={v => updatePair(i, "tgt_pk_col", v)} cols={schemaCache[tgtSchemaKey]} loading={schemaLoading[tgtSchemaKey]} failed={schemaFailed[tgtSchemaKey]} />}
                    </div>
                  </div>

                  {/* Numeric */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls} style={{ color: "var(--text-muted)" }}>Numeric Column</label>
                      <ColSelect value={p.numeric_col} onChange={v => updatePair(i, "numeric_col", v)} cols={schemaCache[srcSchemaKey]} loading={schemaLoading[srcSchemaKey]} failed={schemaFailed[srcSchemaKey]} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <label className="text-xs font-black uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Target Numeric</label>
                        <OverrideToggle active={ov.numeric} onClick={() => toggleOverride(i, "numeric")} />
                      </div>
                      {ov.numeric && <ColSelect value={p.tgt_numeric_col} onChange={v => updatePair(i, "tgt_numeric_col", v)} cols={schemaCache[tgtSchemaKey]} loading={schemaLoading[tgtSchemaKey]} failed={schemaFailed[tgtSchemaKey]} />}
                    </div>
                  </div>

                  {/* Date */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls} style={{ color: "var(--text-muted)" }}>Date Column <span className="font-normal normal-case">(optional)</span></label>
                      <ColSelect value={p.date_col} onChange={v => updatePair(i, "date_col", v)} cols={schemaCache[srcSchemaKey]} loading={schemaLoading[srcSchemaKey]} failed={schemaFailed[srcSchemaKey]} optional />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <label className="text-xs font-black uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Target Date</label>
                        <OverrideToggle active={ov.date} onClick={() => toggleOverride(i, "date")} />
                      </div>
                      {ov.date && <ColSelect value={p.tgt_date_col} onChange={v => updatePair(i, "tgt_date_col", v)} cols={schemaCache[tgtSchemaKey]} loading={schemaLoading[tgtSchemaKey]} failed={schemaFailed[tgtSchemaKey]} optional />}
                    </div>
                  </div>

                  {p.date_col && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls} style={{ color: "var(--text-muted)" }}>Date Start</label>
                        <input className="nb-input" type="date" value={p.date_start} onChange={e => updatePair(i, "date_start", e.target.value)} />
                      </div>
                      <div>
                        <label className={labelCls} style={{ color: "var(--text-muted)" }}>Date End</label>
                        <input className="nb-input" type="date" value={p.date_end} onChange={e => updatePair(i, "date_end", e.target.value)} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-5">
            <button
              onClick={runAll}
              disabled={running || !canRun}
              className="nb-btn px-6 py-2.5 text-sm text-white rounded-lg font-black"
              style={{ background: "var(--accent)" }}
            >
              {running ? "Running…" : "▶ Run Validation"}
            </button>
            {running && (
              <div className="mt-3 max-w-sm">
                <div className="flex justify-between text-xs font-bold mb-1" style={{ color: "var(--text-muted)" }}>
                  <span>Running validations…</span><span>{Math.round(progress)}%</span>
                </div>
                <div className="h-3 rounded-sm overflow-hidden" style={{ background: "#d0d0e8", border: "2px solid var(--border)" }}>
                  <div className="h-full transition-all duration-300" style={{ width: `${progress}%`, background: "var(--accent)" }} />
                </div>
              </div>
            )}
            {error && (
              <div className="mt-3 nb-card-sm flex items-start gap-2 px-4 py-3 max-w-2xl" style={{ background: "#fee2e2", borderColor: "var(--danger)" }}>
                <span className="font-black flex-shrink-0" style={{ color: "var(--danger)" }}>✗</span>
                <p className="text-sm font-mono break-all" style={{ color: "var(--danger)" }}>{error}</p>
                <button onClick={() => setError(null)} className="ml-auto font-black text-lg leading-none flex-shrink-0" style={{ color: "var(--danger)" }}>×</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 3 */}
      {results && (
        <div className="nb-card p-6">
          <div className="flex items-center justify-between mb-4 pb-2" style={{ borderBottom: "2px solid var(--border)" }}>
            <h2 className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>3 — Results</h2>
            <span className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>Saved to Reports</span>
          </div>
          <ValidationResults results={results} />
        </div>
      )}
    </div>
  );
}

function OverrideToggle({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="nb-btn text-xs px-2 py-0.5 rounded font-black"
      style={{
        background: active ? "var(--accent)" : "#fff",
        color: active ? "#fff" : "#6b6b8a",
        borderColor: active ? "var(--accent)" : "var(--border)",
      }}
    >
      {active ? "custom ✓" : "same as src"}
    </button>
  );
}

function ColSelect({ value, onChange, cols, optional, loading, failed }: {
  value: string; onChange: (v: string) => void;
  cols?: { column_name: string }[]; optional?: boolean;
  loading?: boolean; failed?: boolean;
}) {
  if (loading) return <select className="nb-input" disabled><option>Loading columns…</option></select>;
  if (cols?.length) {
    return (
      <select className="nb-input" value={value} onChange={e => onChange(e.target.value)}>
        {optional && <option value="">— none —</option>}
        {!optional && <option value="">Select column…</option>}
        {cols.map(c => <option key={c.column_name} value={c.column_name}>{c.column_name}</option>)}
      </select>
    );
  }
  return (
    <input className="nb-input" value={value} onChange={e => onChange(e.target.value)}
      placeholder={failed ? "Schema timed out — type column name" : optional ? "optional" : "e.g. id"} />
  );
}
