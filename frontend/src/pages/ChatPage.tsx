import { useEffect, useState } from "react";
import { useConnStore } from "../store/connections";
import { useChatHistoryStore } from "../store/chatHistory";
import * as api from "../lib/api";
import type { ChatPreviewResponse, ChatExecuteResponse, ChatSideInfo } from "../lib/types";

const labelCls = "block text-xs font-black uppercase tracking-wide mb-1";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function estimateBqCost(bytes: number): string {
  const cost = (bytes / 1024 ** 4) * 6.25;
  return cost < 0.01 ? "< $0.01" : `~$${cost.toFixed(4)}`;
}

function SidePreview({ label, info }: { label: string; info: ChatSideInfo }) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--accent)" }}>{label}</h3>
      {info.error && <p className="text-sm font-bold text-red-500">{info.error}</p>}
      {info.sql && (
        <div>
          <span className="text-xs font-black" style={{ color: "var(--text-muted)" }}>Generated SQL</span>
          <pre className="text-sm overflow-x-auto whitespace-pre-wrap mt-1" style={{ color: "var(--text)" }}>{info.sql}</pre>
        </div>
      )}
      <div className="flex flex-wrap gap-3 text-sm">
        {info.row_count != null && (
          <div className="nb-card px-3 py-1.5">
            <span className="font-black">{info.row_count.toLocaleString()}</span>
            <span style={{ color: "var(--text-muted)" }}> rows</span>
          </div>
        )}
        {info.estimated_bytes != null && (
          <div className="nb-card px-3 py-1.5">
            <span className="font-black">{formatBytes(info.estimated_bytes)}</span>
            <span className="ml-1 font-black" style={{ color: "var(--accent)" }}>{estimateBqCost(info.estimated_bytes)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultComparison({ source, target }: { source: ChatSideInfo; target: ChatSideInfo }) {
  if (!source.results.length && !target.results.length) return null;
  if (source.error || target.error) return null;

  const srcCols = source.results.length ? Object.keys(source.results[0]) : [];
  const tgtCols = target.results.length ? Object.keys(target.results[0]) : [];
  const commonCols = srcCols.filter(c => tgtCols.includes(c));

  const rowCountMatch = source.results.length === target.results.length;
  const maxRows = Math.min(source.results.length, target.results.length);

  const normalizeCell = (v: unknown): string => {
    const s = String(v ?? "").trim();
    const n = Number(s);
    if (s !== "" && !isNaN(n)) return String(n);
    return s;
  };

  const sortRows = (rows: Record<string, unknown>[]) =>
    [...rows].sort((a, b) => {
      for (const col of commonCols) {
        const av = normalizeCell(a[col]), bv = normalizeCell(b[col]);
        if (av < bv) return -1;
        if (av > bv) return 1;
      }
      return 0;
    });

  const srcSorted = sortRows(source.results);
  const tgtSorted = sortRows(target.results);

  let matchedCells = 0;
  let warnCells = 0;
  let totalCells = 0;
  const colDiffs: Record<string, number> = {};
  for (const col of commonCols) {
    colDiffs[col] = 0;
    for (let i = 0; i < maxRows; i++) {
      totalCells++;
      const sv = normalizeCell(srcSorted[i][col]);
      const tv = normalizeCell(tgtSorted[i][col]);
      const sn = Number(sv), tn = Number(tv);
      if (sv === tv) { matchedCells++; }
      else if (!isNaN(sn) && !isNaN(tn) && Math.abs(sn - tn) < 10) { warnCells++; colDiffs[col]++; }
      else colDiffs[col]++;
    }
  }
  const matchPct = totalCells ? Math.round((matchedCells / totalCells) * 100) : 0;
  const hasError = matchedCells + warnCells < totalCells;
  const hasWarn = !hasError && warnCells > 0;
  const cellColor = !hasError && !hasWarn ? "var(--success, #16a34a)" : hasWarn ? "var(--warn, #d97706)" : "var(--danger, #dc2626)";
  const cellIcon = !hasError && !hasWarn ? "✓" : hasWarn ? "⚠" : "✗";
  const allMatch = rowCountMatch && !hasError && !hasWarn && srcCols.length === tgtCols.length;

  return (
    <div className="nb-card p-5 space-y-3">
      <div className="flex items-center gap-3">
        <span className="text-lg">{allMatch ? "✅" : "⚠️"}</span>
        <h3 className="text-xs font-black uppercase tracking-widest" style={{ color: allMatch ? "var(--success)" : "var(--warn, #d97706)" }}>
          {allMatch ? "Results Match" : "Differences Found"}
        </h3>
      </div>

      <div className="grid grid-cols-3 gap-3 text-sm">
        <div className="nb-card px-3 py-2">
          <span className="text-xs font-black block" style={{ color: "var(--text-muted)" }}>Row Count</span>
          <span className="font-black" style={{ color: rowCountMatch ? "var(--success, #16a34a)" : "var(--danger, #dc2626)" }}>
            {source.results.length} vs {target.results.length} {rowCountMatch ? "✓" : "✗"}
          </span>
        </div>
        <div className="nb-card px-3 py-2">
          <span className="text-xs font-black block" style={{ color: "var(--text-muted)" }}>Columns</span>
          <span className="font-black" style={{ color: srcCols.length === tgtCols.length ? "var(--success, #16a34a)" : "var(--danger, #dc2626)" }}>
            {srcCols.length} vs {tgtCols.length} {srcCols.length === tgtCols.length ? "✓" : "✗"}
          </span>
        </div>
        <div className="nb-card px-3 py-2">
          <span className="text-xs font-black block" style={{ color: "var(--text-muted)" }}>Cell Match</span>
          <span className="font-black" style={{ color: cellColor }}>
            {matchPct}% ({matchedCells}/{totalCells}) {cellIcon}
          </span>
        </div>
      </div>

      {Object.entries(colDiffs).some(([, d]) => d > 0) && (
        <div>
          <span className="text-xs font-black" style={{ color: "var(--text-muted)" }}>Mismatched columns:</span>
          <div className="flex flex-wrap gap-2 mt-1">
            {Object.entries(colDiffs).filter(([, d]) => d > 0).map(([col, d]) => (
              <span key={col} className="nb-badge text-xs" style={{ background: "var(--badge-fail-bg, #fee2e2)", color: "var(--badge-fail-text, #dc2626)", borderColor: "var(--badge-fail-text, #dc2626)" }}>
                {col}: {d} diff{d > 1 ? "s" : ""}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SideResults({ label, info }: { label: string; info: ChatSideInfo }) {
  const cols = info.results.length ? Object.keys(info.results[0]) : [];
  return (
    <div>
      <h3 className="text-xs font-black uppercase tracking-widest mb-2" style={{ color: "var(--accent)" }}>{label}</h3>
      {info.error && <p className="text-sm font-bold text-red-500 mb-2">{info.error}</p>}
      {cols.length > 0 ? (
        <div className="overflow-hidden rounded-md" style={{ border: "2px solid var(--border)" }}>
          <div className="p-2" style={{ borderBottom: "2px solid var(--border)" }}>
            <span className="text-xs font-black" style={{ color: "var(--text-muted)" }}>{info.results.length} row{info.results.length !== 1 ? "s" : ""}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full nb-table">
              <thead><tr>{cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {info.results.map((row, i) => (
                  <tr key={i}>{cols.map(c => <td key={c}>{String(row[c] ?? "")}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !info.error && (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>No rows returned</p>
      )}
    </div>
  );
}

export default function ChatPage({ enabled = true, disabledReason }: { enabled?: boolean; disabledReason?: string | null }) {
  if (!enabled) {
    return (
      <div className="nb-card p-10 text-center">
        <p className="text-sm font-bold" style={{ color: "var(--text-muted)" }}>
          {disabledReason ?? "Chat is disabled. Set GEMINI_API_KEY or OPENAI_API_KEY in the backend .env file to enable this feature."}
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
  const [question, setQuestion] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [retrying, setRetrying] = useState(false);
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
    const tables = await api.listTables(connId);
    side === "src" ? setSrcTables(tables) : setTgtTables(tables);
  };

  const reset = () => { setPreview(null); setResult(null); setError(""); setQueryHistory([]); setQueryPage(0); };

  const handleAsk = async () => {
    if (!srcId || !tgtId || !srcTable || !tgtTable || !question.trim()) return;
    reset();
    setPreviewing(true);
    try {
      setProgressPct(10); setProgressLabel("Generating source SQL…");
      const srcInfo = await api.chatPreviewOne(question, srcId, srcTable);
      setProgressPct(50); setProgressLabel("Generating target SQL…");
      const tgtInfo = await api.chatPreviewOne(question, tgtId, tgtTable);
      setProgressPct(100); setProgressLabel("Done");
      const res: ChatPreviewResponse = { source: srcInfo, target: tgtInfo };
      setPreview(res);
      setQueryHistory([res]);
      setQueryPage(0);
      if (res.source.error || res.target.error) {
        const msgs: string[] = [];
        if (res.source.error) msgs.push(`[Source] ${res.source.error}`);
        if (res.target.error) msgs.push(`[Target] ${res.target.error}`);
        setError(msgs.join("\n"));
      }
    } catch (e: unknown) {
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || (e instanceof Error ? e.message : "Request failed"));
    } finally {
      setPreviewing(false);
      setProgressPct(0); setProgressLabel("");
    }
  };

  const handleExecute = async () => {
    if (!preview || !srcId || !tgtId) return;
    setExecuting(true);
    setError("");
    try {
      setProgressPct(10); setProgressLabel("Executing source query…");
      const srcRes = await api.chatExecuteOne(preview.source.sql, srcId);
      setProgressPct(55); setProgressLabel("Executing target query…");
      const tgtRes = await api.chatExecuteOne(preview.target.sql, tgtId);
      setProgressPct(90); setProgressLabel("Comparing results…");
      const res: ChatExecuteResponse = { source: srcRes, target: tgtRes };
      applyResult(res);
      setProgressPct(100); setProgressLabel("Done");
    } catch (e: unknown) {
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || (e instanceof Error ? e.message : "Request failed"));
    } finally {
      setExecuting(false);
      setProgressPct(0); setProgressLabel("");
    }
  };

  const handleRetry = async () => {
    if (!result || !srcId || !tgtId) return;
    setRetrying(true);
    setError("");
    setProgressPct(15); setProgressLabel("AI fixing failed queries…");
    try {
      const res = await api.chatFix({
        question,
        src_connection_id: srcId, src_table: srcTable,
        src_failed_sql: result.source.sql, src_error: result.source.error || "",
        tgt_connection_id: tgtId, tgt_table: tgtTable,
        tgt_failed_sql: result.target.sql, tgt_error: result.target.error || "",
      });
      setProgressPct(60); setProgressLabel("Executing fixed queries…");
      // Add fixed query as new history page
      const fixedPreview: ChatPreviewResponse = {
        source: { ...preview!.source, sql: res.source.sql },
        target: { ...preview!.target, sql: res.target.sql },
      };
      setQueryHistory(prev => [...prev, fixedPreview]);
      setQueryPage(queryHistory.length); // point to the new last entry
      setPreview(fixedPreview);
      applyResult(res);
      setProgressPct(100); setProgressLabel("Done");
    } catch (e: unknown) {
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || (e instanceof Error ? e.message : "Request failed"));
    } finally {
      setRetrying(false);
      setProgressPct(0); setProgressLabel("");
    }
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
    const srcName = connections.find(c => c.id === srcId)?.name || srcId;
    const tgtName = connections.find(c => c.id === tgtId)?.name || tgtId;
    addChatRun({
      question, srcConn: srcName, tgtConn: tgtName,
      srcTable, tgtTable,
      srcSql: res.source.sql, tgtSql: res.target.sql,
      srcResults: res.source.results, tgtResults: res.target.results,
      srcError: res.source.error || undefined, tgtError: res.target.error || undefined,
      success: !hasErr, fixes: queryHistory.length > 0 ? queryHistory.length - 1 : 0,
    });
  };

  const hasResultError = result && (result.source.error || result.target.error);
  const canAsk = srcId && tgtId && srcTable && tgtTable && question.trim();

  return (
    <div className="space-y-6">
      {/* Connections */}
      <div className="nb-card p-6">
        <h2 className="text-xs font-black uppercase tracking-widest mb-4 pb-2" style={{ color: "var(--text-muted)", borderBottom: "2px solid var(--border)" }}>
          1 — Select Connections
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls} style={{ color: "var(--text-muted)" }}>Source Connection</label>
            <select className="nb-input" value={srcId} onChange={e => { setSrcId(e.target.value); loadTables(e.target.value, "src"); setSrcTable(""); reset(); }}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} style={{ color: "var(--text-muted)" }}>Target Connection</label>
            <select className="nb-input" value={tgtId} onChange={e => { setTgtId(e.target.value); loadTables(e.target.value, "tgt"); setTgtTable(""); reset(); }}>
              <option value="">Select…</option>
              {connections.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Tables + Question */}
      {srcId && tgtId && (
        <div className="nb-card p-6 space-y-4">
          <h2 className="text-xs font-black uppercase tracking-widest mb-2 pb-2" style={{ color: "var(--text-muted)", borderBottom: "2px solid var(--border)" }}>
            2 — Select Tables & Ask
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls} style={{ color: "var(--text-muted)" }}>Source Table</label>
              <select className="nb-input" value={srcTable} onChange={e => { setSrcTable(e.target.value); reset(); }}>
                <option value="">Select table…</option>
                {srcTables.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} style={{ color: "var(--text-muted)" }}>Target Table</label>
              <select className="nb-input" value={tgtTable} onChange={e => { setTgtTable(e.target.value); reset(); }}>
                <option value="">Select table…</option>
                {tgtTables.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls} style={{ color: "var(--text-muted)" }}>Question</label>
            <div className="flex gap-3">
              <input
                className="nb-input flex-1"
                placeholder="e.g. What is the highest salary in this company?"
                value={question}
                onChange={e => setQuestion(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleAsk()}
              />
              <button
                onClick={handleAsk}
                disabled={previewing || !canAsk}
                className="nb-btn px-5 py-2 text-sm text-white rounded-lg disabled:opacity-40"
                style={{ background: "var(--accent)" }}
              >
                {previewing ? "Generating…" : "Ask"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress */}
      {progressPct > 0 && (
        <div className="nb-card p-4">
          <div className="flex justify-between text-xs font-bold mb-1" style={{ color: "var(--text-muted)" }}>
            <span>{progressLabel}</span><span>{progressPct}%</span>
          </div>
          <div className="h-3 rounded-sm overflow-hidden" style={{ background: "#d0d0e8", border: "2px solid var(--border)" }}>
            <div className="h-full transition-all duration-300" style={{ width: `${progressPct}%`, background: "var(--accent)" }} />
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="nb-card p-4" style={{ borderColor: "#dc2626" }}>
          <p className="text-sm font-bold text-red-500 whitespace-pre-wrap">{error}</p>
        </div>
      )}

      {/* 3 — Generated Query */}
      {preview && (
        <div className="nb-card p-6 space-y-4">
          <div className="flex items-center justify-between mb-2 pb-2" style={{ borderBottom: "2px solid var(--border)" }}>
            <h2 className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
              3 — Generated Query
            </h2>
            {queryHistory.length > 1 && (
              <div className="flex gap-1">
                {queryHistory.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setQueryPage(i)}
                    className="nb-btn px-2.5 py-1 text-xs font-black rounded"
                    style={{
                      background: i === queryPage ? "var(--accent)" : "var(--card)",
                      color: i === queryPage ? "#fff" : "var(--text-muted)",
                      borderColor: i === queryPage ? "var(--accent)" : "var(--border)",
                    }}
                  >
                    {i === 0 ? "Original" : `Fix #${i}`}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-6">
            <SidePreview label="Source" info={queryHistory[queryPage] ? queryHistory[queryPage].source : preview.source} />
            <SidePreview label="Target" info={queryHistory[queryPage] ? queryHistory[queryPage].target : preview.target} />
          </div>
          {!result && (
            <div className="flex gap-3 pt-2">
              <button
                onClick={handleExecute}
                disabled={executing || (!preview.source.sql && !preview.target.sql)}
                className="nb-btn px-5 py-2 text-sm text-white rounded-lg disabled:opacity-40"
                style={{ background: "#16a34a" }}
              >
                {executing ? "Running…" : "Confirm & Execute"}
              </button>
              <button onClick={reset} className="nb-btn px-5 py-2 text-sm rounded-lg" style={{ background: "var(--card)", color: "var(--text)" }}>
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4 — Query Results */}
      {result && (
        <div className="space-y-2">
          <h2 className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
            4 — Query Results
          </h2>
          <ResultComparison source={result.source} target={result.target} />
          <div className="grid grid-cols-2 gap-6">
            <div className="nb-card p-5"><SideResults label="Source" info={result.source} /></div>
            <div className="nb-card p-5"><SideResults label="Target" info={result.target} /></div>
          </div>
          {hasResultError && (
            <div className="flex gap-3 pt-2">
              <button
                onClick={handleRetry}
                disabled={retrying}
                className="nb-btn px-5 py-2 text-sm text-white rounded-lg disabled:opacity-40"
                style={{ background: "var(--accent)" }}
              >
                {retrying ? "Fixing…" : "🔄 Retry with AI Fix"}
              </button>
              <button onClick={reset} className="nb-btn px-5 py-2 text-sm rounded-lg" style={{ background: "var(--card)", color: "var(--text)" }}>
                Cancel
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
