import { useEffect, useState } from "react";
import { useConnStore } from "../store/connections";
import { useChatHistoryStore } from "../store/chatHistory";
import * as api from "../lib/api";
import type { ChatPreviewResponse, ChatExecuteResponse, ChatSideInfo } from "../lib/types";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function SqlBlock({ label, info, status }: { label: string; info: ChatSideInfo | null; status: "idle" | "loading" | "done" | "error" }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <p className="text-xs font-semibold" style={{ color: "var(--accent)" }}>{label}</p>
        {status === "loading" && <span className="text-xs animate-pulse" style={{ color: "var(--text-muted)" }}>⟳ Generating…</span>}
        {status === "done" && <span className="text-xs" style={{ color: "var(--success)" }}>✓</span>}
        {status === "error" && <span className="text-xs" style={{ color: "var(--danger)" }}>✗</span>}
      </div>
      {info?.error && <p className="text-xs font-medium mb-2" style={{ color: "var(--danger)" }}>{info.error}</p>}
      {info?.sql && (
        <pre className="text-xs whitespace-pre-wrap p-3 rounded-lg overflow-x-auto" style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}>{info.sql}</pre>
      )}
      {status === "loading" && !info?.sql && (
        <div className="h-16 rounded-lg animate-pulse" style={{ background: "var(--border)" }} />
      )}
      <div className="flex gap-3 mt-2 text-xs" style={{ color: "var(--text-muted)" }}>
        {info?.row_count != null && <span>{info.row_count.toLocaleString()} rows</span>}
        {info?.estimated_bytes != null && <span>{formatBytes(info.estimated_bytes)}</span>}
      </div>
    </div>
  );
}

function ResultTable({ label, info, status }: { label: string; info: ChatSideInfo; status?: "idle" | "loading" | "done" | "error" }) {
  const cols = info.results.length ? Object.keys(info.results[0]) : [];
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <p className="text-xs font-semibold" style={{ color: "var(--accent)" }}>{label}</p>
        {status === "loading" && <span className="text-xs animate-pulse" style={{ color: "var(--text-muted)" }}>⟳ Executing…</span>}
        {status === "done" && <span className="text-xs" style={{ color: "var(--success)" }}>✓</span>}
        {status === "error" && <span className="text-xs" style={{ color: "var(--danger)" }}>✗</span>}
      </div>
      {info.error && <p className="text-xs font-medium mb-2" style={{ color: "var(--danger)" }}>{info.error}</p>}
      {cols.length > 0 ? (
        <div className="overflow-x-auto rounded-lg" style={{ border: "1px solid var(--border)" }}>
          <table className="w-full nb-table">
            <thead><tr>{cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{info.results.map((row, i) => (
              <tr key={i}>{cols.map(c => <td key={c} className="text-xs">{String(row[c] ?? "")}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : !info.error && <p className="text-xs" style={{ color: "var(--text-muted)" }}>No rows returned</p>}
    </div>
  );
}

function DiffSummary({ source, target }: { source: ChatSideInfo; target: ChatSideInfo }) {
  if (!source.results.length && !target.results.length) return null;
  if (source.error || target.error) return null;

  const srcCols = source.results.length ? Object.keys(source.results[0]) : [];
  const tgtCols = target.results.length ? Object.keys(target.results[0]) : [];
  const commonCols = srcCols.filter(c => tgtCols.includes(c));
  const rowMatch = source.results.length === target.results.length;
  const colMatch = srcCols.length === tgtCols.length;
  const maxRows = Math.min(source.results.length, target.results.length);

  const norm = (v: unknown) => { const s = String(v ?? "").trim(); const n = Number(s); return s !== "" && !isNaN(n) ? String(n) : s; };
  const sortRows = (rows: Record<string, unknown>[]) => [...rows].sort((a, b) => {
    for (const col of commonCols) { const av = norm(a[col]), bv = norm(b[col]); if (av < bv) return -1; if (av > bv) return 1; } return 0;
  });

  const srcSorted = sortRows(source.results);
  const tgtSorted = sortRows(target.results);
  let matched = 0, total = 0;
  for (const col of commonCols) for (let i = 0; i < maxRows; i++) { total++; if (norm(srcSorted[i][col]) === norm(tgtSorted[i][col])) matched++; }
  const pct = total ? Math.round((matched / total) * 100) : 100;
  const allMatch = rowMatch && colMatch && pct === 100;

  return (
    <div className="nb-card p-4">
      <div className="flex items-center gap-3 mb-3">
        <span className="text-lg">{allMatch ? "✅" : "⚠️"}</span>
        <span className="text-sm font-semibold" style={{ color: allMatch ? "var(--success)" : "var(--warn)" }}>
          {allMatch ? "Results Match" : "Differences Found"}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Metric label="Row Count" value={`${source.results.length} vs ${target.results.length}`} ok={rowMatch} />
        <Metric label="Columns" value={`${srcCols.length} vs ${tgtCols.length}`} ok={colMatch} />
        <Metric label="Cell Match" value={`${pct}%`} ok={pct === 100} />
      </div>
    </div>
  );
}

function Metric({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="p-3 rounded-lg" style={{ background: "var(--bg)" }}>
      <p className="text-xs" style={{ color: "var(--text-muted)" }}>{label}</p>
      <p className="text-sm font-semibold mt-0.5" style={{ color: ok ? "var(--success)" : "var(--danger)" }}>{value} {ok ? "✓" : "✗"}</p>
    </div>
  );
}

export default function ChatPage({ enabled = true, disabledReason }: { enabled?: boolean; disabledReason?: string | null }) {
  if (!enabled) {
    return (
      <div className="nb-card p-10 text-center max-w-2xl mx-auto">
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          {disabledReason ?? "Chat is disabled. Set OPENAI_API_KEY in the backend to enable."}
        </p>
      </div>
    );
  }

  const { connections, fetch } = useConnStore();
  const { addRun: addChatRun } = useChatHistoryStore();
  const [srcId, setSrcId] = useState("");
  const [tgtId, setTgtId] = useState("");
  const [srcTables, setSrcTables] = useState<string[]>([]);
  const [tgtTables, setTgtTables] = useState<string[]>([]);
  const [srcTable, setSrcTable] = useState("");
  const [tgtTable, setTgtTable] = useState("");
  const [loadingTables, setLoadingTables] = useState<{ src: boolean; tgt: boolean }>({ src: false, tgt: false });
  const [question, setQuestion] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [srcStatus, setSrcStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [tgtStatus, setTgtStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [preview, setPreview] = useState<ChatPreviewResponse | null>(null);
  const [queryHistory, setQueryHistory] = useState<ChatPreviewResponse[]>([]);
  const [queryPage, setQueryPage] = useState(0);
  const [result, setResult] = useState<ChatExecuteResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => { fetch(); }, [fetch]);

  const loadTables = async (connId: string, side: "src" | "tgt") => {
    if (!connId) { side === "src" ? setSrcTables([]) : setTgtTables([]); return; }
    setLoadingTables(p => ({ ...p, [side]: true }));
    try {
      const tables = await api.listTables(connId);
      side === "src" ? setSrcTables(tables) : setTgtTables(tables);
    } finally {
      setLoadingTables(p => ({ ...p, [side]: false }));
    }
  };

  const reset = () => { setPreview(null); setResult(null); setError(""); setQueryHistory([]); setQueryPage(0); setSrcStatus("idle"); setTgtStatus("idle"); };

  const handleAsk = async () => {
    if (!srcId || !tgtId || !srcTable || !tgtTable || !question.trim()) return;
    reset(); setPreviewing(true);
    setSrcStatus("loading"); setTgtStatus("loading");
    try {
      setProgressPct(10); setProgressLabel("Generating SQL…");
      const [srcInfo, tgtInfo] = await Promise.all([
        api.chatPreviewOne(question, srcId, srcTable).then(r => { setSrcStatus(r.error ? "error" : "done"); return r; }),
        api.chatPreviewOne(question, tgtId, tgtTable).then(r => { setTgtStatus(r.error ? "error" : "done"); return r; }),
      ]);
      setProgressPct(100); setProgressLabel("Done");
      const res: ChatPreviewResponse = { source: srcInfo, target: tgtInfo };
      setPreview(res); setQueryHistory([res]); setQueryPage(0);
      if (res.source.error || res.target.error) {
        const msgs: string[] = [];
        if (res.source.error) msgs.push(`[Source] ${res.source.error}`);
        if (res.target.error) msgs.push(`[Target] ${res.target.error}`);
        setError(msgs.join("\n"));
      }
    } catch (e: unknown) {
      setSrcStatus("error"); setTgtStatus("error");
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || (e instanceof Error ? e.message : "Request failed"));
    } finally { setPreviewing(false); setProgressPct(0); setProgressLabel(""); }
  };

  const handleExecute = async () => {
    if (!preview || !srcId || !tgtId) return;
    setExecuting(true); setError("");
    setSrcStatus("loading"); setTgtStatus("loading");
    try {
      setProgressPct(10); setProgressLabel("Executing queries…");
      const [srcRes, tgtRes] = await Promise.all([
        api.chatExecuteOne(preview.source.sql, srcId).then(r => { setSrcStatus(r.error ? "error" : "done"); return r; }),
        api.chatExecuteOne(preview.target.sql, tgtId).then(r => { setTgtStatus(r.error ? "error" : "done"); return r; }),
      ]);
      setProgressPct(100); setProgressLabel("Done");
      applyResult({ source: srcRes, target: tgtRes });
    } catch (e: unknown) {
      setSrcStatus("error"); setTgtStatus("error");
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || (e instanceof Error ? e.message : "Request failed"));
    } finally { setExecuting(false); setProgressPct(0); setProgressLabel(""); }
  };

  const handleRetry = async () => {
    if (!result || !srcId || !tgtId) return;
    setRetrying(true); setError("");
    setProgressPct(15); setProgressLabel("AI fixing failed queries…");
    try {
      const res = await api.chatFix({
        question, src_connection_id: srcId, src_table: srcTable,
        src_failed_sql: result.source.sql, src_error: result.source.error || "",
        tgt_connection_id: tgtId, tgt_table: tgtTable,
        tgt_failed_sql: result.target.sql, tgt_error: result.target.error || "",
      });
      setProgressPct(60); setProgressLabel("Executing fixed queries…");
      const fixedPreview: ChatPreviewResponse = { source: { ...preview!.source, sql: res.source.sql }, target: { ...preview!.target, sql: res.target.sql } };
      setQueryHistory(prev => [...prev, fixedPreview]);
      setQueryPage(queryHistory.length);
      setPreview(fixedPreview);
      applyResult(res);
      setProgressPct(100); setProgressLabel("Done");
    } catch (e: unknown) {
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || (e instanceof Error ? e.message : "Request failed"));
    } finally { setRetrying(false); setProgressPct(0); setProgressLabel(""); }
  };

  const applyResult = (res: ChatExecuteResponse) => {
    setResult(res);
    const hasErr = !!(res.source.error || res.target.error);
    if (hasErr) {
      const msgs: string[] = [];
      if (res.source.error) msgs.push(`[Source] ${res.source.error}`);
      if (res.target.error) msgs.push(`[Target] ${res.target.error}`);
      setError(msgs.join("\n"));
    }
    addChatRun({
      question, srcConn: connections.find(c => c.id === srcId)?.name || srcId,
      tgtConn: connections.find(c => c.id === tgtId)?.name || tgtId,
      srcTable, tgtTable, srcSql: res.source.sql, tgtSql: res.target.sql,
      srcResults: res.source.results, tgtResults: res.target.results,
      srcError: res.source.error || undefined, tgtError: res.target.error || undefined,
      success: !hasErr, fixes: queryHistory.length > 0 ? queryHistory.length - 1 : 0,
    });
  };

  const hasResultError = result && (result.source.error || result.target.error);
  const canAsk = srcId && tgtId && srcTable && tgtTable && question.trim();

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Connection Selector - pinned */}
      <div className="nb-card p-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="text-xs font-medium mb-1 block" style={{ color: "var(--text-muted)" }}>Source Connection</label>
            <select className="nb-input" value={srcId} onChange={e => { setSrcId(e.target.value); loadTables(e.target.value, "src"); setSrcTable(""); reset(); }}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block" style={{ color: "var(--text-muted)" }}>Source Table</label>
            <select className="nb-input" value={srcTable} onChange={e => { setSrcTable(e.target.value); reset(); }} disabled={loadingTables.src}>
              <option value="">{loadingTables.src ? "Loading…" : "Select…"}</option>
              {srcTables.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block" style={{ color: "var(--text-muted)" }}>Target Connection</label>
            <select className="nb-input" value={tgtId} onChange={e => { setTgtId(e.target.value); loadTables(e.target.value, "tgt"); setTgtTable(""); reset(); }}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block" style={{ color: "var(--text-muted)" }}>Target Table</label>
            <select className="nb-input" value={tgtTable} onChange={e => { setTgtTable(e.target.value); reset(); }} disabled={loadingTables.tgt}>
              <option value="">{loadingTables.tgt ? "Loading…" : "Select…"}</option>
              {tgtTables.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Question Input */}
      <div className="nb-card p-5">
        <label className="text-xs font-medium mb-2 block" style={{ color: "var(--text-muted)" }}>Describe your validation check</label>
        <div className="flex gap-3">
          <input className="nb-input flex-1" placeholder="e.g. What is the highest salary in this company?"
            value={question} onChange={e => setQuestion(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAsk()} />
          <button onClick={handleAsk} disabled={previewing || !canAsk}
            className="nb-btn px-5 py-2 text-sm text-white rounded-lg font-medium disabled:opacity-40" style={{ background: "var(--accent)" }}>
            {previewing ? "Generating…" : "Ask"}
          </button>
        </div>
      </div>

      {/* Progress */}
      {progressPct > 0 && (
        <div className="nb-card p-4">
          <div className="flex justify-between text-xs mb-1" style={{ color: "var(--text-muted)" }}>
            <span>{progressLabel}</span><span>{progressPct}%</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
            <div className="h-full rounded-full transition-all duration-300" style={{ width: `${progressPct}%`, background: "var(--accent)" }} />
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="nb-card p-4" style={{ background: "var(--danger-light)", borderColor: "var(--danger)" }}>
          <p className="text-sm whitespace-pre-wrap" style={{ color: "var(--danger)" }}>{error}</p>
        </div>
      )}

      {/* Generated SQL Pair - show as soon as generating starts */}
      {(preview || previewing) && (
        <div className="nb-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>Generated SQL</h3>
            {queryHistory.length > 1 && (
              <div className="flex gap-1">
                {queryHistory.map((_, i) => (
                  <button key={i} onClick={() => setQueryPage(i)}
                    className="px-2.5 py-1 text-xs font-medium rounded-full transition-all"
                    style={{ background: i === queryPage ? "var(--accent)" : "var(--bg)", color: i === queryPage ? "#fff" : "var(--text-muted)", border: `1px solid ${i === queryPage ? "var(--accent)" : "var(--border)"}` }}>
                    {i === 0 ? "Original" : `Fix #${i}`}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-5">
            <SqlBlock label="Source" info={queryHistory[queryPage]?.source ?? preview?.source ?? null} status={srcStatus} />
            <SqlBlock label="Target" info={queryHistory[queryPage]?.target ?? preview?.target ?? null} status={tgtStatus} />
          </div>
          {preview && !result && (
            <div className="flex gap-3 pt-2">
              <button onClick={handleExecute} disabled={executing || (!preview.source.sql && !preview.target.sql)}
                className="nb-btn px-5 py-2 text-sm text-white rounded-lg font-medium disabled:opacity-40" style={{ background: "var(--success)" }}>
                {executing ? "Running…" : "▶ Execute"}
              </button>
              <button onClick={reset} className="nb-btn px-4 py-2 text-sm rounded-lg font-medium" style={{ background: "var(--card)", color: "var(--text)" }}>Cancel</button>
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <DiffSummary source={result.source} target={result.target} />
          <div className="grid grid-cols-2 gap-5">
            <div className="nb-card p-5"><ResultTable label="Source Results" info={result.source} status={srcStatus} /></div>
            <div className="nb-card p-5"><ResultTable label="Target Results" info={result.target} status={tgtStatus} /></div>
          </div>
          {hasResultError && (
            <div className="flex gap-3">
              <button onClick={handleRetry} disabled={retrying}
                className="nb-btn px-5 py-2 text-sm text-white rounded-lg font-medium disabled:opacity-40" style={{ background: "var(--accent)" }}>
                {retrying ? "Fixing…" : "🔄 Fix with AI"}
              </button>
              <button onClick={reset} className="nb-btn px-4 py-2 text-sm rounded-lg font-medium" style={{ background: "var(--card)", color: "var(--text)" }}>New Query</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
