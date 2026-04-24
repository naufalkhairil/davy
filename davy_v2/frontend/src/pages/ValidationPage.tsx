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

const inputCls = "border border-gray-200 dark:border-gray-600 rounded-lg px-2 py-1.5 text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 dark:text-gray-100";
const selectCls = `${inputCls} cursor-pointer`;
const labelCls = "block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1";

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

  const [schemaLoading, setSchemaLoading] = useState<Record<string, boolean>>({});
  const [schemaFailed, setSchemaFailed] = useState<Record<string, boolean>>({});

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

  // Auto-fetch schema when a table is selected so column dropdowns populate immediately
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
      {/* Step 1: Connections */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4 uppercase tracking-wide">1 — Select Connections</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Source Connection</label>
            <select className={selectCls} value={srcId} onChange={e => handleSrcConn(e.target.value)}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Target Connection</label>
            <select className={selectCls} value={tgtId} onChange={e => handleTgtConn(e.target.value)}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Step 2: Table pairs */}
      {srcId && tgtId && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">2 — Configure Table Pairs</h2>
            <button onClick={addPair} className="text-xs text-blue-600 border border-blue-200 dark:border-blue-800 px-3 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors">
              + Add Pair
            </button>
          </div>

          <div className="space-y-4">
            {pairs.map((p, i) => {
              const ov = tgtOverrides[i] ?? { pk: false, numeric: false, date: false };
              const srcSchemaKey = `${srcId}:${p.src_table}`;
              const tgtSchemaKey = `${tgtId}:${p.tgt_table}`;
              return (
                <div key={i} className="border border-gray-100 dark:border-gray-700 rounded-lg p-4 space-y-3">
                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Pair {i + 1}</span>
                    {pairs.length > 1 && (
                      <button onClick={() => removePair(i)} className="text-xs text-red-500 hover:text-red-700">Remove</button>
                    )}
                  </div>

                  {/* Table selectors */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Source Table</label>
                      <select className={selectCls} value={p.src_table} onChange={e => handleTableSelect(i, "src", e.target.value)}>
                        <option value="">{loadingTables.src ? "Loading…" : "Select table…"}</option>
                        {srcTables.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      {p.src_table && (
                        <button onClick={() => fetchSchemaFor(srcId, p.src_table)} className="text-xs text-blue-600 hover:underline mt-1">
                          {openSchema === srcSchemaKey ? "Hide schema" : "View schema"}
                        </button>
                      )}
                      {openSchema === srcSchemaKey && schemaCache[srcSchemaKey] && (
                        <div className="mt-1 bg-gray-50 dark:bg-gray-800 rounded-lg p-2">
                          <SchemaPreview columns={schemaCache[srcSchemaKey]} />
                        </div>
                      )}
                    </div>
                    <div>
                      <label className={labelCls}>Target Table</label>
                      <select className={selectCls} value={p.tgt_table} onChange={e => handleTableSelect(i, "tgt", e.target.value)}>
                        <option value="">{loadingTables.tgt ? "Loading…" : "Select table…"}</option>
                        {tgtTables.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      {p.tgt_table && (
                        <button onClick={() => fetchSchemaFor(tgtId, p.tgt_table)} className="text-xs text-blue-600 hover:underline mt-1">
                          {openSchema === tgtSchemaKey ? "Hide schema" : "View schema"}
                        </button>
                      )}
                      {openSchema === tgtSchemaKey && schemaCache[tgtSchemaKey] && (
                        <div className="mt-1 bg-gray-50 dark:bg-gray-800 rounded-lg p-2">
                          <SchemaPreview columns={schemaCache[tgtSchemaKey]} />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PK */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>PK Column</label>
                      <ColSelect cls={selectCls} value={p.pk_col} onChange={v => updatePair(i, "pk_col", v)} cols={schemaCache[srcSchemaKey]} loading={schemaLoading[srcSchemaKey]} failed={schemaFailed[srcSchemaKey]} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <label className={labelCls.replace("mb-1", "")}>Target PK</label>
                        <button type="button" onClick={() => toggleOverride(i, "pk")} className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${ov.pk ? "bg-blue-600 text-white border-blue-600" : "border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-blue-400"}`}>
                          {ov.pk ? "custom ✓" : "same as src"}
                        </button>
                      </div>
                      {ov.pk && <ColSelect cls={selectCls} value={p.tgt_pk_col} onChange={v => updatePair(i, "tgt_pk_col", v)} cols={schemaCache[tgtSchemaKey]} loading={schemaLoading[tgtSchemaKey]} failed={schemaFailed[tgtSchemaKey]} />}
                    </div>
                  </div>

                  {/* Numeric */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Numeric Column</label>
                      <ColSelect cls={selectCls} value={p.numeric_col} onChange={v => updatePair(i, "numeric_col", v)} cols={schemaCache[srcSchemaKey]} loading={schemaLoading[srcSchemaKey]} failed={schemaFailed[srcSchemaKey]} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <label className={labelCls.replace("mb-1", "")}>Target Numeric</label>
                        <button type="button" onClick={() => toggleOverride(i, "numeric")} className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${ov.numeric ? "bg-blue-600 text-white border-blue-600" : "border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-blue-400"}`}>
                          {ov.numeric ? "custom ✓" : "same as src"}
                        </button>
                      </div>
                      {ov.numeric && <ColSelect cls={selectCls} value={p.tgt_numeric_col} onChange={v => updatePair(i, "tgt_numeric_col", v)} cols={schemaCache[tgtSchemaKey]} loading={schemaLoading[tgtSchemaKey]} failed={schemaFailed[tgtSchemaKey]} />}
                    </div>
                  </div>

                  {/* Date */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Date Column <span className="text-gray-400 font-normal">(optional)</span></label>
                      <ColSelect cls={selectCls} value={p.date_col} onChange={v => updatePair(i, "date_col", v)} cols={schemaCache[srcSchemaKey]} loading={schemaLoading[srcSchemaKey]} failed={schemaFailed[srcSchemaKey]} optional />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <label className={labelCls.replace("mb-1", "")}>Target Date</label>
                        <button type="button" onClick={() => toggleOverride(i, "date")} className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${ov.date ? "bg-blue-600 text-white border-blue-600" : "border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-blue-400"}`}>
                          {ov.date ? "custom ✓" : "same as src"}
                        </button>
                      </div>
                      {ov.date && <ColSelect cls={selectCls} value={p.tgt_date_col} onChange={v => updatePair(i, "tgt_date_col", v)} cols={schemaCache[tgtSchemaKey]} loading={schemaLoading[tgtSchemaKey]} failed={schemaFailed[tgtSchemaKey]} optional />}
                    </div>
                  </div>

                  {p.date_col && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Date Start</label>
                        <input className={inputCls} type="date" value={p.date_start} onChange={e => updatePair(i, "date_start", e.target.value)} />
                      </div>
                      <div>
                        <label className={labelCls}>Date End</label>
                        <input className={inputCls} type="date" value={p.date_end} onChange={e => updatePair(i, "date_end", e.target.value)} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-4">
            <button onClick={runAll} disabled={running || !canRun}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium px-5 py-2 rounded-lg transition-colors">
              {running ? "Running…" : "Run Validation"}
            </button>
            {running && (
              <div className="mt-3 max-w-sm">
                <div className="flex justify-between text-xs text-gray-400 mb-1">
                  <span>Running validations…</span><span>{Math.round(progress)}%</span>
                </div>
                <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}
            {error && (
              <div className="mt-3 flex items-start gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-4 py-3 max-w-2xl">
                <span className="text-red-500 mt-0.5 flex-shrink-0">✗</span>
                <p className="text-sm text-red-700 dark:text-red-400 font-mono break-all">{error}</p>
                <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600 flex-shrink-0 text-lg leading-none">×</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Results */}
      {results && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">3 — Results</h2>
            <span className="text-xs text-gray-400">Saved to Reports</span>
          </div>
          <ValidationResults results={results} />
        </div>
      )}
    </div>
  );
}

function ColSelect({ cls, value, onChange, cols, optional, loading, failed }: {
  cls: string; value: string; onChange: (v: string) => void;
  cols?: { column_name: string }[]; optional?: boolean;
  loading?: boolean; failed?: boolean;
}) {
  if (loading) {
    return <select className={cls} disabled><option>Loading columns…</option></select>;
  }
  if (cols?.length) {
    return (
      <select className={cls} value={value} onChange={e => onChange(e.target.value)}>
        {optional && <option value="">— none —</option>}
        {!optional && <option value="">Select column…</option>}
        {cols.map(c => <option key={c.column_name} value={c.column_name}>{c.column_name}</option>)}
      </select>
    );
  }
  // failed or no schema yet — free text input
  return (
    <input className={cls} value={value} onChange={e => onChange(e.target.value)}
      placeholder={failed ? "Schema timed out — type column name" : optional ? "optional" : "e.g. id"} />
  );
}
