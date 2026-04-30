import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHistoryStore, type ValidationRun } from "../store/validationHistory";
import { useChatHistoryStore, type ChatRun } from "../store/chatHistory";

const statusBadge = (passed: boolean) => (
  <span className="nb-badge" style={{
    background: passed ? "var(--badge-pass-bg)" : "var(--badge-fail-bg)",
    color: passed ? "var(--badge-pass-text)" : "var(--badge-fail-text)",
    borderColor: passed ? "var(--badge-pass-text)" : "var(--badge-fail-text)",
  }}>
    {passed ? "✓ Passed" : "✗ Failed"}
  </span>
);

const STAT_COLORS = ["var(--stat1)", "var(--stat2)", "var(--stat3)", "var(--stat4)"];
const STAT_ICONS = [
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-5 h-5"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg>,
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-5 h-5"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>,
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-5 h-5"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-5 h-5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>,
];

export default function OverviewPage() {
  const { runs } = useHistoryStore();
  const { runs: chatRuns } = useChatHistoryStore();
  const navigate = useNavigate();

  const totalRuns = runs.length;
  const totalPairs = runs.reduce((s, r) => s + r.results.length, 0);
  const totalFailed = runs.reduce((s, r) => s + r.results.filter(x => !x.passed).length, 0);
  const avgPassRate = totalRuns ? Math.round(runs.reduce((s, r) => s + r.passRate, 0) / totalRuns) : 0;

  const exportRun = (run: ValidationRun) => {
    const pairs = run.pairs || [];
    if (!pairs.length) return;
    const blob = new Blob([JSON.stringify({ pairs }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `validation-${run.id.slice(0, 8)}-${new Date(run.runAt).toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = [
    { label: "Total Runs", value: totalRuns },
    { label: "Table Pairs Validated", value: totalPairs },
    { label: "Issues Found", value: totalFailed },
    { label: "Avg Pass Rate", value: `${avgPassRate}%` },
  ];

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {stats.map(({ label, value }, i) => (
          <div key={label} className="nb-card p-5 flex items-center gap-4">
            <div
              className="w-11 h-11 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: STAT_COLORS[i], border: "2px solid var(--border)", color: "var(--text)" }}
            >
              {STAT_ICONS[i]}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>{label}</p>
              <p className="text-2xl font-black" style={{ color: "var(--text)" }}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Recent validations */}
      <div className="nb-card overflow-hidden">
        <div className="px-5 py-4" style={{ borderBottom: "2px solid var(--border)", background: "var(--bg)" }}>
          <h2 className="text-sm font-black uppercase tracking-wide" style={{ color: "var(--text)" }}>Recent Validations</h2>
        </div>
        {runs.length === 0 ? (
          <div className="p-10 text-center font-bold" style={{ color: "var(--text-muted)" }}>
            No validations run yet. Go to Validations to get started.
          </div>
        ) : (
          <table className="w-full nb-table">
            <thead>
              <tr>
                {["Run At", "Table Pairs", "Pass Rate", "Status", ""].map(h => <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {runs.slice(0, 10).map(run => (
                <tr key={run.id} onClick={() => navigate(`/run/${run.id}`)} className="cursor-pointer">
                  <td className="font-medium">{new Date(run.runAt).toLocaleString()}</td>
                  <td>{run.results.map(r => `${r.src_table} → ${r.tgt_table}`).join(", ")}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2.5 rounded-sm overflow-hidden" style={{ background: "#d0d0e8", border: "1.5px solid var(--border)" }}>
                        <div
                          className="h-full"
                          style={{
                            width: `${run.passRate}%`,
                            background: run.passRate >= 90 ? "var(--success)" : run.passRate >= 70 ? "var(--warn)" : "var(--danger)",
                          }}
                        />
                      </div>
                      <span className="font-bold">{run.passRate}%</span>
                    </div>
                  </td>
                  <td>{statusBadge(run.passed)}</td>
                  <td>
                    <button
                      onClick={e => { e.stopPropagation(); exportRun(run); }}
                      disabled={!run.pairs?.length}
                      className="nb-btn px-2.5 py-1 text-xs font-black rounded disabled:opacity-30"
                      style={{ background: "var(--card)", color: "var(--text)" }}
                      title={run.pairs?.length ? "Export to JSON" : "No config data — re-run this validation to enable export"}
                    >↓ JSON</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Recent Chat Queries */}
      <ChatHistoryTable chatRuns={chatRuns} />
    </div>
  );
}

function MiniTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (!rows.length) return <p className="text-xs" style={{ color: "var(--text-muted)" }}>No rows</p>;
  const cols = Object.keys(rows[0]);
  return (
    <div className="overflow-x-auto rounded-md" style={{ border: "2px solid var(--border)" }}>
      <table className="w-full nb-table">
        <thead><tr>{cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.slice(0, 20).map((row, i) => (
          <tr key={i}>{cols.map(c => <td key={c}>{String(row[c] ?? "")}</td>)}</tr>
        ))}</tbody>
      </table>
      {rows.length > 20 && <div className="p-2 text-xs font-bold text-center" style={{ color: "var(--text-muted)" }}>…and {rows.length - 20} more rows</div>}
    </div>
  );
}

function ChatHistoryTable({ chatRuns }: { chatRuns: ChatRun[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="nb-card overflow-hidden">
      <div className="px-5 py-4" style={{ borderBottom: "2px solid var(--border)", background: "var(--bg)" }}>
        <h2 className="text-sm font-black uppercase tracking-wide" style={{ color: "var(--text)" }}>Recent Chat Queries</h2>
      </div>
      {chatRuns.length === 0 ? (
        <div className="p-10 text-center font-bold" style={{ color: "var(--text-muted)" }}>
          No chat queries yet. Go to Chat to get started.
        </div>
      ) : (
        <table className="w-full nb-table">
          <thead>
            <tr>
              {["Time", "Question", "Source → Target", "Fixes", "Status"].map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {chatRuns.slice(0, 10).map(run => (
              <>
                <tr key={run.id} onClick={() => setExpanded(expanded === run.id ? null : run.id)} className="cursor-pointer">
                  <td className="font-medium whitespace-nowrap">{new Date(run.runAt).toLocaleString()}</td>
                  <td className="max-w-xs truncate">{run.question}</td>
                  <td className="whitespace-nowrap">{run.srcConn} ({run.srcTable}) → {run.tgtConn} ({run.tgtTable})</td>
                  <td>{run.fixes > 0 ? `${run.fixes} fix${run.fixes > 1 ? "es" : ""}` : "—"}</td>
                  <td>{statusBadge(run.success)}</td>
                </tr>
                {expanded === run.id && (
                  <tr key={`${run.id}-detail`}>
                    <td colSpan={5} className="p-0">
                      <div className="p-4 space-y-4" style={{ background: "var(--bg)" }}>
                        {/* SQL row */}
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <h4 className="text-xs font-black uppercase mb-1" style={{ color: "var(--accent)" }}>Source SQL</h4>
                            <pre className="text-xs whitespace-pre-wrap overflow-x-auto p-2 rounded" style={{ background: "var(--card)", color: "var(--text)" }}>{run.srcSql}</pre>
                            {run.srcError && <p className="text-xs font-bold text-red-500 mt-1">{run.srcError}</p>}
                          </div>
                          <div>
                            <h4 className="text-xs font-black uppercase mb-1" style={{ color: "var(--accent)" }}>Target SQL</h4>
                            <pre className="text-xs whitespace-pre-wrap overflow-x-auto p-2 rounded" style={{ background: "var(--card)", color: "var(--text)" }}>{run.tgtSql}</pre>
                            {run.tgtError && <p className="text-xs font-bold text-red-500 mt-1">{run.tgtError}</p>}
                          </div>
                        </div>
                        {/* Results row */}
                        <div className="grid grid-cols-2 gap-4 items-start">
                          <div>
                            <h4 className="text-xs font-black uppercase mb-1" style={{ color: "var(--accent)" }}>Source Results</h4>
                            <MiniTable rows={run.srcResults || []} />
                          </div>
                          <div>
                            <h4 className="text-xs font-black uppercase mb-1" style={{ color: "var(--accent)" }}>Target Results</h4>
                            <MiniTable rows={run.tgtResults || []} />
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
