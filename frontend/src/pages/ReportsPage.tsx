import { useState } from "react";
import { useHistoryStore } from "../store/validationHistory";
import ValidationResults from "../components/ValidationResults";
import * as api from "../lib/api";

const statusBadge = (passed: boolean) => (
  <span className="nb-badge" style={{
    background: passed ? "var(--badge-pass-bg)" : "var(--badge-fail-bg)",
    color: passed ? "var(--badge-pass-text)" : "var(--badge-fail-text)",
    borderColor: passed ? "var(--badge-pass-text)" : "var(--badge-fail-text)",
  }}>
    {passed ? "✓ Passed" : "✗ Failed"}
  </span>
);

export default function ReportsPage() {
  const { runs, removeRun } = useHistoryStore();
  const [expanded, setExpanded] = useState<string | null>(null);

  const download = async (runId: string) => {
    const run = runs.find(r => r.id === runId);
    if (!run) return;
    const md = await api.generateReport(run.results);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = `validation_report_${run.runAt.slice(0, 19).replace(/[T:]/g, "-")}.md`;
    a.click();
  };

  return (
    <div className="space-y-4">
      {runs.length === 0 ? (
        <div className="nb-card p-10 text-center font-bold" style={{ color: "var(--text-muted)" }}>
          No reports yet. Run a validation to generate reports.
        </div>
      ) : (
        runs.map(run => (
          <div key={run.id} className="nb-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4">
              <div className="flex items-center gap-4">
                {statusBadge(run.passed)}
                <span className="text-sm font-bold" style={{ color: "var(--text)" }}>{new Date(run.runAt).toLocaleString()}</span>
                <span className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>
                  {run.results.length} pair{run.results.length !== 1 ? "s" : ""} · {run.passRate}% pass rate
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setExpanded(expanded === run.id ? null : run.id)}
                  className="nb-btn text-xs px-3 py-1.5 rounded-md font-black"
                  style={{ background: "#fff", color: "#1a1a2e" }}
                >
                  {expanded === run.id ? "Hide" : "View"}
                </button>
                <button
                  onClick={() => download(run.id)}
                  className="nb-btn text-xs px-3 py-1.5 rounded-md font-black"
                  style={{ background: "var(--accent)", color: "#fff" }}
                >
                  📄 Download
                </button>
                <button
                  onClick={() => removeRun(run.id)}
                  className="nb-btn text-xs px-3 py-1.5 rounded-md font-black text-white"
                  style={{ background: "var(--danger)", borderColor: "var(--danger)" }}
                >
                  Delete
                </button>
              </div>
            </div>
            {expanded === run.id && (
              <div className="p-5" style={{ borderTop: "2px solid var(--border)" }}>
                <ValidationResults results={run.results} />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
