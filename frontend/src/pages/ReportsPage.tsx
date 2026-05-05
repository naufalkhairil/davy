import { useState, useEffect } from "react";
import { useHistoryStore } from "../store/validationHistory";
import ValidationResults from "../components/ValidationResults";
import * as api from "../lib/api";

export default function ReportsPage() {
  const { runs, removeRun, fetch: fetchRuns } = useHistoryStore();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [generating, setGenerating] = useState<string | null>(null);

  useEffect(() => { fetchRuns(); }, [fetchRuns]);

  const download = async (runId: string) => {
    const run = runs.find(r => r.id === runId);
    if (!run) return;
    setGenerating(runId);
    try {
      const md = await api.generateReport(run.results);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
      a.download = `validation_report_${run.runAt.slice(0, 10)}.md`;
      a.click();
    } finally { setGenerating(null); }
  };

  return (
    <div className="space-y-4 max-w-6xl">
      <div className="flex items-center justify-between">
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          {runs.length} report{runs.length !== 1 ? "s" : ""} available
        </p>
      </div>

      {runs.length === 0 ? (
        <div className="nb-card p-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
          No reports yet. Run a validation to generate reports.
        </div>
      ) : (
        <div className="space-y-3">
          {runs.map(run => (
            <div key={run.id} className="nb-card overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4">
                <div className="flex items-center gap-4">
                  <span className="nb-badge" style={{
                    background: run.passed ? "var(--success-light)" : "var(--danger-light)",
                    color: run.passed ? "var(--success)" : "var(--danger)",
                  }}>{run.passed ? "✓ Passed" : "✗ Failed"}</span>
                  <div>
                    <p className="text-sm font-medium" style={{ color: "var(--text)" }}>{new Date(run.runAt).toLocaleString()}</p>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {run.results.length} pair{run.results.length !== 1 ? "s" : ""} · {run.passRate}% pass rate
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setExpanded(expanded === run.id ? null : run.id)}
                    className="nb-btn text-xs px-3 py-1.5 rounded-md font-medium" style={{ background: "var(--card)", color: "var(--text)" }}>
                    {expanded === run.id ? "Hide" : "Preview"}
                  </button>
                  <button onClick={() => download(run.id)} disabled={generating === run.id}
                    className="nb-btn text-xs px-3 py-1.5 rounded-md font-medium text-white" style={{ background: "var(--accent)" }}>
                    {generating === run.id ? "Generating…" : "📄 Download .md"}
                  </button>
                  <button onClick={() => removeRun(run.id)}
                    className="nb-btn text-xs px-3 py-1.5 rounded-md font-medium text-white" style={{ background: "var(--danger)" }}>
                    Delete
                  </button>
                </div>
              </div>
              {expanded === run.id && (
                <div className="p-6 border-t" style={{ borderColor: "var(--border)" }}>
                  <ValidationResults results={run.results} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
