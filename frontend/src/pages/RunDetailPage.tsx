import { useParams, useNavigate } from "react-router-dom";
import { useHistoryStore } from "../store/validationHistory";
import ValidationResults from "../components/ValidationResults";
import { useEffect } from "react";

export default function RunDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { runs, fetch: fetchRuns } = useHistoryStore();
  const navigate = useNavigate();

  useEffect(() => { if (!runs.length) fetchRuns(); }, [runs.length, fetchRuns]);

  const run = runs.find(r => r.id === id);

  if (!run) return (
    <div className="text-center py-16 font-bold" style={{ color: "var(--text-muted)" }}>
      <p className="mb-4">Run not found.</p>
      <button onClick={() => navigate("/")} className="nb-btn px-4 py-2 text-sm rounded-lg font-black" style={{ background: "var(--accent)", color: "#fff" }}>
        ← Back to Overview
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate("/")}
          className="nb-btn text-sm px-3 py-1.5 rounded-md font-black flex items-center gap-1"
          style={{ background: "#fff", color: "#1a1a2e" }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4"><polyline points="15 18 9 12 15 6"/></svg>
          Overview
        </button>
        <span className="text-sm font-bold" style={{ color: "var(--text-muted)" }}>{new Date(run.runAt).toLocaleString()}</span>
        <span className="nb-badge" style={{
          background: run.passed ? "var(--success-light)" : "var(--danger-light)",
          color: run.passed ? "var(--success)" : "var(--danger)",
        }}>
          {run.passed ? "✓ Passed" : "✗ Failed"}
        </span>
      </div>
      <div className="nb-card p-6">
        <ValidationResults results={run.results} />
      </div>
    </div>
  );
}
