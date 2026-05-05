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
  src_table: "", tgt_table: "", pk_col: "", tgt_pk_col: "",
  numeric_col: "", tgt_numeric_col: "", date_col: "", tgt_date_col: "",
  date_start: "", date_end: "",
});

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
  const [srcProgress, setSrcProgress] = useState<{ pct: number; step: string }>({ pct: 0, step: "" });
  const [tgtProgress, setTgtProgress] = useState<{ pct: number; step: string }>({ pct: 0, step: "" });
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
    try { const tables = await api.listTables(connId); side === "src" ? setSrcTables(tables) : setTgtTables(tables); }
    finally { setLoadingTables(p => ({ ...p, [side]: false })); }
  };

  const updatePair = (i: number, k: keyof PairRow, v: string) =>
    setPairs(p => p.map((r, j) => j === i ? { ...r, [k]: v } : r));

  const fetchSchemaKey = async (connId: string, table: string) => {
    const key = `${connId}:${table}`;
    if (schemaCache[key] || schemaLoading[key]) return;
    setSchemaLoading(p => ({ ...p, [key]: true }));
    setSchemaFailed(p => ({ ...p, [key]: false }));
    try {
      const schema = await Promise.race([api.fetchSchema(connId, table), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000))]);
      setSchemaCache(p => ({ ...p, [key]: schema }));
    } catch { setSchemaFailed(p => ({ ...p, [key]: true })); }
    finally { setSchemaLoading(p => ({ ...p, [key]: false })); }
  };

  const handleTableSelect = (i: number, side: "src" | "tgt", table: string) => {
    updatePair(i, side === "src" ? "src_table" : "tgt_table", table);
    if (table) fetchSchemaKey(side === "src" ? srcId : tgtId, table);
  };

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
    setRunning(true); setResults(null); setSrcProgress({ pct: 0, step: "" }); setTgtProgress({ pct: 0, step: "" }); setError(null);
    try {
      const payload: TablePair[] = pairs.map(p => ({
        src_conn_id: srcId, tgt_conn_id: tgtId,
        src_table: p.src_table, tgt_table: p.tgt_table,
        pk_col: p.pk_col, ...(p.tgt_pk_col ? { tgt_pk_col: p.tgt_pk_col } : {}),
        numeric_col: p.numeric_col, ...(p.tgt_numeric_col ? { tgt_numeric_col: p.tgt_numeric_col } : {}),
        ...(p.date_col ? { date_col: p.date_col, ...(p.tgt_date_col ? { tgt_date_col: p.tgt_date_col } : {}), ...(p.date_start ? { date_start: p.date_start } : {}), ...(p.date_end ? { date_end: p.date_end } : {}) } : {}),
      }));
      const res = await api.runValidation(payload, (pct, _pair, step, side) => {
        if (side === "src") setSrcProgress({ pct, step });
        else setTgtProgress({ pct, step });
      });
      setSrcProgress({ pct: 100, step: "Done" }); setTgtProgress({ pct: 100, step: "Done" });
      setTimeout(() => { setResults(res); addRun(res, payload); setRunning(false); setSrcProgress({ pct: 0, step: "" }); setTgtProgress({ pct: 0, step: "" }); }, 400);
    } catch (e: unknown) {
      setSrcProgress({ pct: 0, step: "" }); setTgtProgress({ pct: 0, step: "" }); setRunning(false);
      const detail = (e as { response?: { data?: { detail?: string } }; message?: string })?.response?.data?.detail ?? (e as Error)?.message ?? "Unknown error";
      setError(String(detail));
    }
  };

  const canRun = srcId && tgtId && pairs.length > 0 && pairs.every(p => p.src_table && p.tgt_table && p.pk_col && p.numeric_col);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const parsed: TablePair[] = data.pairs;
      if (!parsed?.length) { setError("JSON must contain a \"pairs\" array"); return; }
      setResults(null); setError(null);
      const first = parsed[0];
      setSrcId(first.src_conn_id); setTgtId(first.tgt_conn_id);
      try { setSrcTables(await api.listTables(first.src_conn_id)); } catch { setSrcTables([]); }
      try { setTgtTables(await api.listTables(first.tgt_conn_id)); } catch { setTgtTables([]); }
      setPairs(parsed.map(p => ({
        src_table: p.src_table, tgt_table: p.tgt_table,
        pk_col: p.pk_col, tgt_pk_col: p.tgt_pk_col || "",
        numeric_col: p.numeric_col, tgt_numeric_col: p.tgt_numeric_col || "",
        date_col: p.date_col || "", tgt_date_col: p.tgt_date_col || "",
        date_start: p.date_start || "", date_end: p.date_end || "",
      })));
      const overrides: Record<number, { pk: boolean; numeric: boolean; date: boolean }> = {};
      parsed.forEach((p, i) => {
        const pk = !!p.tgt_pk_col, numeric = !!p.tgt_numeric_col, date = !!p.tgt_date_col;
        if (pk || numeric || date) overrides[i] = { pk, numeric, date };
      });
      setTgtOverrides(overrides);
      await Promise.all(parsed.flatMap(p => [fetchSchemaKey(first.src_conn_id, p.src_table), fetchSchemaKey(first.tgt_conn_id, p.tgt_table)]));
    } catch { setError("Invalid JSON file"); }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Import */}
      <div className="flex justify-end">
        <label className="nb-btn px-4 py-2 text-sm font-medium rounded-lg cursor-pointer" style={{ background: "var(--card)", color: "var(--text)" }}>
          ↑ Import JSON
          <input type="file" accept=".json" onChange={handleImport} className="hidden" />
        </label>
      </div>

      {error && !srcId && (
        <div className="nb-card-sm flex items-center gap-2 px-4 py-3" style={{ background: "var(--danger-light)", borderColor: "var(--danger)" }}>
          <span style={{ color: "var(--danger)" }}>✗</span>
          <p className="text-sm flex-1" style={{ color: "var(--danger)" }}>{error}</p>
          <button onClick={() => setError(null)} className="font-bold" style={{ color: "var(--danger)" }}>×</button>
        </div>
      )}

      {/* Step 1: Connections */}
      <div className="nb-card p-6">
        <StepHeader step={1} title="Select Connections" />
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <Label>Source Connection</Label>
            <select className="nb-input" value={srcId} onChange={e => { setSrcId(e.target.value); loadTables(e.target.value, "src"); }}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
          <div>
            <Label>Target Connection</Label>
            <select className="nb-input" value={tgtId} onChange={e => { setTgtId(e.target.value); loadTables(e.target.value, "tgt"); }}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Step 2: Table Pairs */}
      {srcId && tgtId && (
        <div className="nb-card p-6">
          <div className="flex items-center justify-between">
            <StepHeader step={2} title="Configure Table Pairs" />
            <button onClick={() => setPairs(p => [...p, emptyPair()])} className="nb-btn text-xs px-3 py-1.5 rounded-md font-medium" style={{ background: "var(--accent-light)", color: "var(--accent)" }}>
              + Add Pair
            </button>
          </div>

          <div className="space-y-4 mt-4">
            {pairs.map((p, i) => {
              const ov = tgtOverrides[i] ?? { pk: false, numeric: false, date: false };
              const srcSchemaKey = `${srcId}:${p.src_table}`;
              const tgtSchemaKey = `${tgtId}:${p.tgt_table}`;
              return (
                <div key={i} className="nb-pair p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold" style={{ color: "var(--accent)" }}>Pair {i + 1}</span>
                    {pairs.length > 1 && (
                      <button onClick={() => setPairs(p => p.filter((_, j) => j !== i))} className="text-xs font-medium" style={{ color: "var(--danger)" }}>Remove</button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Source Table</Label>
                      <select className="nb-input" value={p.src_table} onChange={e => handleTableSelect(i, "src", e.target.value)}>
                        <option value="">{loadingTables.src ? "Loading…" : "Select table…"}</option>
                        {srcTables.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      {p.src_table && <SchemaToggle schemaKey={srcSchemaKey} openSchema={openSchema} onToggle={() => fetchSchemaFor(srcId, p.src_table)} cache={schemaCache} />}
                    </div>
                    <div>
                      <Label>Target Table</Label>
                      <select className="nb-input" value={p.tgt_table} onChange={e => handleTableSelect(i, "tgt", e.target.value)}>
                        <option value="">{loadingTables.tgt ? "Loading…" : "Select table…"}</option>
                        {tgtTables.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      {p.tgt_table && <SchemaToggle schemaKey={tgtSchemaKey} openSchema={openSchema} onToggle={() => fetchSchemaFor(tgtId, p.tgt_table)} cache={schemaCache} />}
                    </div>
                  </div>

                  {/* PK */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>PK Column</Label>
                      <ColSelect value={p.pk_col} onChange={v => updatePair(i, "pk_col", v)} cols={schemaCache[srcSchemaKey]} loading={schemaLoading[srcSchemaKey]} failed={schemaFailed[srcSchemaKey]} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Label noMargin>Target PK</Label>
                        <OverrideToggle active={ov.pk} onClick={() => toggleOverride(i, "pk")} />
                      </div>
                      {ov.pk && <ColSelect value={p.tgt_pk_col} onChange={v => updatePair(i, "tgt_pk_col", v)} cols={schemaCache[tgtSchemaKey]} loading={schemaLoading[tgtSchemaKey]} failed={schemaFailed[tgtSchemaKey]} />}
                    </div>
                  </div>

                  {/* Numeric */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Numeric Column</Label>
                      <ColSelect value={p.numeric_col} onChange={v => updatePair(i, "numeric_col", v)} cols={schemaCache[srcSchemaKey]} loading={schemaLoading[srcSchemaKey]} failed={schemaFailed[srcSchemaKey]} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Label noMargin>Target Numeric</Label>
                        <OverrideToggle active={ov.numeric} onClick={() => toggleOverride(i, "numeric")} />
                      </div>
                      {ov.numeric && <ColSelect value={p.tgt_numeric_col} onChange={v => updatePair(i, "tgt_numeric_col", v)} cols={schemaCache[tgtSchemaKey]} loading={schemaLoading[tgtSchemaKey]} failed={schemaFailed[tgtSchemaKey]} />}
                    </div>
                  </div>

                  {/* Date */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Date Column (optional)</Label>
                      <ColSelect value={p.date_col} onChange={v => updatePair(i, "date_col", v)} cols={schemaCache[srcSchemaKey]} loading={schemaLoading[srcSchemaKey]} failed={schemaFailed[srcSchemaKey]} optional />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Label noMargin>Target Date</Label>
                        <OverrideToggle active={ov.date} onClick={() => toggleOverride(i, "date")} />
                      </div>
                      {ov.date && <ColSelect value={p.tgt_date_col} onChange={v => updatePair(i, "tgt_date_col", v)} cols={schemaCache[tgtSchemaKey]} loading={schemaLoading[tgtSchemaKey]} failed={schemaFailed[tgtSchemaKey]} optional />}
                    </div>
                  </div>

                  {p.date_col && (
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>Date Start</Label><input className="nb-input" type="date" value={p.date_start} onChange={e => updatePair(i, "date_start", e.target.value)} /></div>
                      <div><Label>Date End</Label><input className="nb-input" type="date" value={p.date_end} onChange={e => updatePair(i, "date_end", e.target.value)} /></div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-5">
            <button onClick={runAll} disabled={running || !canRun}
              className="nb-btn px-6 py-2.5 text-sm text-white rounded-lg font-medium" style={{ background: "var(--accent)" }}>
              {running ? "Running…" : "▶ Run Validation"}
            </button>
            {running && (
              <div className="mt-3 max-w-sm space-y-2">
                <ProgressBar label="Source" pct={srcProgress.pct} step={srcProgress.step} />
                <ProgressBar label="Target" pct={tgtProgress.pct} step={tgtProgress.step} />
              </div>
            )}
            {error && (
              <div className="mt-3 nb-card-sm flex items-center gap-2 px-4 py-3 max-w-2xl" style={{ background: "var(--danger-light)" }}>
                <span style={{ color: "var(--danger)" }}>✗</span>
                <p className="text-sm flex-1 font-mono" style={{ color: "var(--danger)" }}>{error}</p>
                <button onClick={() => setError(null)} className="font-bold" style={{ color: "var(--danger)" }}>×</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Results */}
      {results && (
        <div className="nb-card p-6">
          <StepHeader step={3} title="Results" />
          <div className="mt-4">
            <ValidationResults results={results} />
          </div>
        </div>
      )}
    </div>
  );
}

function ProgressBar({ label, pct, step }: { label: string; pct: number; step: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1" style={{ color: "var(--text-muted)" }}>
        <span><span className="font-medium">{label}</span>{step ? ` — ${step}` : " — Starting…"}</span>
        <span>{pct}%</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, background: "var(--accent)" }} />
      </div>
    </div>
  );
}

function StepHeader({ step, title }: { step: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: "var(--accent)" }}>{step}</span>
      <h2 className="text-sm font-semibold" style={{ color: "var(--text)" }}>{title}</h2>
    </div>
  );
}

function Label({ children, noMargin }: { children: React.ReactNode; noMargin?: boolean }) {
  return <label className={`block text-xs font-medium ${noMargin ? "" : "mb-1.5"}`} style={{ color: "var(--text-muted)" }}>{children}</label>;
}

function OverrideToggle({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="text-xs px-2 py-0.5 rounded-full font-medium transition-all"
      style={{ background: active ? "var(--accent)" : "var(--bg)", color: active ? "#fff" : "var(--text-muted)", border: `1px solid ${active ? "var(--accent)" : "var(--border)"}` }}>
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
  return <input className="nb-input" value={value} onChange={e => onChange(e.target.value)}
    placeholder={failed ? "Schema timed out — type column name" : optional ? "optional" : "e.g. id"} />;
}

function SchemaToggle({ schemaKey, openSchema, onToggle, cache }: {
  schemaKey: string; openSchema: string | null; onToggle: () => void; cache: Record<string, SchemaColumn[]>;
}) {
  return (
    <>
      <button onClick={onToggle} className="text-xs font-medium mt-1" style={{ color: "var(--accent)" }}>
        {openSchema === schemaKey ? "▲ Hide schema" : "▼ View schema"}
      </button>
      {openSchema === schemaKey && cache[schemaKey] && (
        <div className="mt-1 p-2 rounded-lg" style={{ background: "var(--bg)", border: "1px solid var(--border)" }}>
          <SchemaPreview columns={cache[schemaKey]} />
        </div>
      )}
    </>
  );
}
