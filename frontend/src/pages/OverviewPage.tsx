import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useHistoryStore, type ValidationRun } from "../store/validationHistory";
import { useChatHistoryStore, type ChatRun } from "../store/chatHistory";

function SuccessRate({ rate }: { rate: number }) {
  const color = rate >= 90 ? "var(--success)" : rate >= 70 ? "var(--warn)" : "var(--danger)";
  return (
    <div className="nb-card p-4 flex items-center gap-4">
      <div className="relative w-14 h-14 flex-shrink-0">
        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--border)" strokeWidth="3" />
          <circle cx="18" cy="18" r="15.5" fill="none" stroke={color} strokeWidth="3"
            strokeDasharray={`${rate * 0.975} 100`} strokeLinecap="round" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold" style={{ color }}>{rate}%</span>
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>Success Rate</p>
        <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
          {rate >= 90 ? "All passing" : rate >= 70 ? "Some issues" : "Failures detected"}
        </p>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, onClick }: { label: string; value: string | number; icon: string; onClick?: () => void }) {
  return (
    <div className={`nb-card p-4 ${onClick ? "cursor-pointer hover:shadow-md transition-shadow" : ""}`} onClick={onClick}>
      <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>{label}</p>
      <div className="flex items-center gap-2 mt-1">
        <span className="text-lg">{icon}</span>
        <p className="text-xl font-bold" style={{ color: "var(--text)" }}>{value}</p>
      </div>
    </div>
  );
}

function TrendChart({ runs }: { runs: ValidationRun[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const last10 = runs.slice(0, 10).reverse();
  if (last10.length < 1) return null;

  const counts = last10.map(r => r.results.length);
  const maxCount = Math.max(...counts, 1);
  const W = 300, H = 80, PAD_X = 8, PAD_TOP = 8, PAD_BOT = 4;
  const n = last10.length;
  const barW = Math.max(4, (W - PAD_X * 2) / n * 0.6);
  const gap = (W - PAD_X * 2) / n;

  const barX = (i: number) => PAD_X + gap * i + gap / 2 - barW / 2;
  const barH = (count: number) => Math.max(2, (count / maxCount) * (H - PAD_TOP - PAD_BOT));
  const barY = (count: number) => H - PAD_BOT - barH(count);

  return (
    <div className="nb-card p-5">
      <h3 className="text-sm font-semibold mb-3" style={{ color: "var(--text)" }}>Validation Counts</h3>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-24" style={{ overflow: "visible" }}>
          {/* Horizontal grid lines */}
          {[0.25, 0.5, 0.75, 1].map(t => {
            const y = H - PAD_BOT - t * (H - PAD_TOP - PAD_BOT);
            return <line key={t} x1={PAD_X} y1={y} x2={W - PAD_X} y2={y} stroke="var(--border)" strokeWidth="0.5" strokeDasharray="3 3" />;
          })}
          {/* Bars */}
          {last10.map((r, i) => {
            const x = barX(i);
            const h = barH(counts[i]);
            const y = barY(counts[i]);
            const isHov = hovered === i;
            const color = r.passRate >= 90 ? "var(--success)" : r.passRate >= 70 ? "var(--warn)" : "var(--danger)";
            return (
              <g key={i} style={{ cursor: "pointer" }}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}>
                <rect x={x} y={y} width={barW} height={h} rx="2"
                  fill={color} opacity={isHov ? 1 : 0.65}
                  style={{ transition: "opacity 0.15s" }} />
                {/* Count label on hover */}
                {isHov && (
                  <text x={x + barW / 2} y={y - 4} textAnchor="middle" fontSize="8" fill={color} fontWeight="600">
                    {counts[i]}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {/* Tooltip */}
        {hovered !== null && (() => {
          const r = last10[hovered];
          const x = barX(hovered) + barW / 2;
          const leftPct = (x / W) * 100;
          return (
            <div className="absolute pointer-events-none z-10 nb-card-sm px-2.5 py-1.5 text-xs shadow-md"
              style={{ bottom: "100%", left: `${Math.min(Math.max(leftPct, 10), 80)}%`, transform: "translateX(-50%)", whiteSpace: "nowrap", marginBottom: 4 }}>
              <p className="font-semibold" style={{ color: "var(--text)" }}>{counts[hovered]} pair{counts[hovered] !== 1 ? "s" : ""}</p>
              <p style={{ color: "var(--text-muted)" }}>{new Date(r.runAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
              <p style={{ color: r.passRate >= 90 ? "var(--success)" : r.passRate >= 70 ? "var(--warn)" : "var(--danger)" }}>{r.passRate}% pass</p>
            </div>
          );
        })()}
      </div>
      {/* X-axis: hourly timestamps */}
      <div className="flex mt-1" style={{ paddingLeft: PAD_X, paddingRight: PAD_X }}>
        {last10.map((r, i) => {
          const d = new Date(r.runAt);
          return (
            <div key={i} className="text-center" style={{ width: `${100 / n}%`, fontSize: "0.6rem", color: "var(--text-light)", lineHeight: 1.2 }}>
              <div>{d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</div>
              <div>{d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { runs, fetch: fetchRuns } = useHistoryStore();
  const { runs: chatRuns, fetch: fetchChats } = useChatHistoryStore();
  const navigate = useNavigate();

  useEffect(() => { fetchRuns(); fetchChats(); }, [fetchRuns, fetchChats]);

  const totalRuns = runs.length;
  const totalPairs = runs.reduce((s, r) => s + r.results.length, 0);
  const totalFailed = runs.reduce((s, r) => s + r.results.filter(x => !x.passed).length, 0);
  const avgPassRate = totalRuns ? Math.round(runs.reduce((s, r) => s + r.passRate, 0) / totalRuns) : 100;

  const exportRun = (run: ValidationRun) => {
    const pairs = run.pairs || [];
    if (!pairs.length) return;
    const blob = new Blob([JSON.stringify({ pairs }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `validation-${run.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Quick Actions */}
      <div className="flex gap-3">
        <button onClick={() => navigate("/validate")} className="nb-btn px-4 py-2 text-sm font-medium text-white rounded-lg" style={{ background: "var(--accent)" }}>+ New Validation</button>
        <button onClick={() => navigate("/connections")} className="nb-btn px-4 py-2 text-sm font-medium rounded-lg" style={{ background: "var(--card)", color: "var(--text)" }}>Add Connection</button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <SuccessRate rate={avgPassRate} />
        <StatCard label="Total Runs" value={totalRuns} icon="▶" />
        <StatCard label="Pairs Validated" value={totalPairs} icon="🔗" />
        <StatCard label="Validation Errors" value={totalFailed} icon="⚠️"
          onClick={totalFailed > 0 ? () => {
            const failedRun = runs.find(r => !r.passed);
            if (failedRun) navigate(`/run/${failedRun.id}`);
          } : undefined}
        />
      </div>

      {/* Trend */}
      <TrendChart runs={runs} />

      {/* Recent Validations */}
      <div className="nb-card overflow-hidden">
        <div className="px-6 py-4 border-b" style={{ borderColor: "var(--border)" }}>
          <h2 className="text-sm font-semibold" style={{ color: "var(--text)" }}>Recent Validations</h2>
        </div>
        {runs.length === 0 ? (
          <div className="p-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
            No validations yet. Run one to see results here.
          </div>
        ) : (
          <table className="w-full nb-table">
            <thead><tr>{["Time", "Table Pairs", "Pass Rate", "Status", ""].map(h => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {runs.slice(0, 10).map(run => (
                <tr key={run.id} onClick={() => navigate(`/run/${run.id}`)} className="cursor-pointer">
                  <td className="font-medium text-sm">{new Date(run.runAt).toLocaleString()}</td>
                  <td className="text-sm">{run.results.map(r => `${r.src_table} → ${r.tgt_table}`).join(", ")}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
                        <div className="h-full rounded-full" style={{
                          width: `${run.passRate}%`,
                          background: run.passRate >= 90 ? "var(--success)" : run.passRate >= 70 ? "var(--warn)" : "var(--danger)",
                        }} />
                      </div>
                      <span className="text-xs font-medium">{run.passRate}%</span>
                    </div>
                  </td>
                  <td>
                    <span className="nb-badge" style={{
                      background: run.passed ? "var(--success-light)" : "var(--danger-light)",
                      color: run.passed ? "var(--success)" : "var(--danger)",
                    }}>{run.passed ? "✓ Passed" : "✗ Failed"}</span>
                  </td>
                  <td>
                    <button onClick={e => { e.stopPropagation(); exportRun(run); }} disabled={!run.pairs?.length}
                      className="nb-btn px-2.5 py-1 text-xs rounded disabled:opacity-30" style={{ background: "var(--card)", color: "var(--text)" }}>
                      ↓ JSON
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Chat History */}
      <ChatHistory chatRuns={chatRuns} />
    </div>
  );
}

function MiniResultTable({ label, rows }: { label: string; rows: Record<string, unknown>[] }) {
  const cols = rows.length ? Object.keys(rows[0]) : [];
  return (
    <div>
      <p className="text-xs font-semibold mb-1" style={{ color: "var(--accent)" }}>{label}</p>
      {cols.length > 0 ? (
        <div className="overflow-x-auto rounded-lg" style={{ border: "1px solid var(--border)" }}>
          <table className="w-full nb-table">
            <thead><tr>{cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{rows.slice(0, 10).map((row, i) => (
              <tr key={i}>{cols.map(c => <td key={c} className="text-xs">{String(row[c] ?? "")}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="text-xs" style={{ color: "var(--text-muted)" }}>No rows</p>}
    </div>
  );
}

function ChatHistory({ chatRuns }: { chatRuns: ChatRun[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  if (chatRuns.length === 0) return null;

  return (
    <div className="nb-card overflow-hidden">
      <div className="px-6 py-4 border-b" style={{ borderColor: "var(--border)" }}>
        <h2 className="text-sm font-semibold" style={{ color: "var(--text)" }}>Recent Chat Queries</h2>
      </div>
      <table className="w-full nb-table">
        <thead><tr>{["Time", "Question", "Source → Target", "Status"].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {chatRuns.slice(0, 10).map(run => (
            <>
              <tr key={run.id} onClick={() => setExpanded(expanded === run.id ? null : run.id)} className="cursor-pointer">
                <td className="text-sm whitespace-nowrap">{new Date(run.runAt).toLocaleString()}</td>
                <td className="text-sm max-w-xs truncate">{run.question}</td>
                <td className="text-sm whitespace-nowrap">{run.srcConn} → {run.tgtConn}</td>
                <td>
                  <span className="nb-badge" style={{
                    background: run.success ? "var(--success-light)" : "var(--danger-light)",
                    color: run.success ? "var(--success)" : "var(--danger)",
                  }}>{run.success ? "✓ Match" : "✗ Mismatch"}</span>
                </td>
              </tr>
              {expanded === run.id && (
                <tr key={`${run.id}-d`}>
                  <td colSpan={4} className="p-0">
                    <div className="p-4 space-y-4" style={{ background: "var(--bg)" }}>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-semibold mb-1" style={{ color: "var(--accent)" }}>Source SQL</p>
                          <pre className="text-xs whitespace-pre-wrap p-2 rounded-lg" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>{run.srcSql}</pre>
                        </div>
                        <div>
                          <p className="text-xs font-semibold mb-1" style={{ color: "var(--accent)" }}>Target SQL</p>
                          <pre className="text-xs whitespace-pre-wrap p-2 rounded-lg" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>{run.tgtSql}</pre>
                        </div>
                      </div>
                      {(run.srcResults?.length > 0 || run.tgtResults?.length > 0) && (
                        <div className="grid grid-cols-2 gap-4">
                          <MiniResultTable label="Source Results" rows={run.srcResults || []} />
                          <MiniResultTable label="Target Results" rows={run.tgtResults || []} />
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>
    </div>
  );
}
