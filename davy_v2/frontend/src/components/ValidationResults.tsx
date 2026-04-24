import { useState } from "react";
import type { ValidationResult } from "../lib/types";

const badge = (r: ValidationResult) => {
  if (r.status === "no_data") return <span className="nb-badge" style={{ background: "#e8e8f5", color: "#6b6b8a" }}>No Data</span>;
  return (
    <span className="nb-badge" style={{
      background: r.passed ? "var(--badge-pass-bg)" : "var(--badge-fail-bg)",
      color: r.passed ? "var(--badge-pass-text)" : "var(--badge-fail-text)",
      borderColor: r.passed ? "var(--badge-pass-text)" : "var(--badge-fail-text)",
    }}>
      {r.passed ? "Passed" : "Failed"}
    </span>
  );
};

const check = (passed: boolean) => (
  <span className="font-black text-base" style={{ color: passed ? "var(--success)" : "var(--danger)" }}>{passed ? "✓" : "✗"}</span>
);

export default function ValidationResults({ results }: { results: ValidationResult[] }) {
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      <div className="nb-card overflow-hidden">
        <table className="w-full nb-table">
          <thead>
            <tr>
              {["Table Pair", "Schema", "Row Count", "PK Integrity", "Aggregates", "Null Rate", "Status", ""].map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={i}>
                <td className="font-black">{r.src_table} → {r.tgt_table}</td>
                <td className="text-center">{check(r.schema.passed)}</td>
                <td className="text-center">{check(r.row_count.passed)}</td>
                <td className="text-center">{check(r.pk_integrity.passed)}</td>
                <td className="text-center">{check(r.aggregates.passed)}</td>
                <td className="text-center">{check(r.null_rate.passed)}</td>
                <td>{badge(r)}</td>
                <td>
                  <button
                    onClick={() => setExpanded(expanded === i ? null : i)}
                    className="nb-btn text-xs px-3 py-1 rounded font-black"
                    style={{ background: "#fff", color: "#1a1a2e" }}
                  >
                    {expanded === i ? "Hide" : "Details"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {expanded !== null && results[expanded] && (() => {
        const r = results[expanded];
        return (
          <div className="space-y-4">
            <DetailTable title="Row Count" passed={r.row_count.passed}>
              <table className="w-full nb-table">
                <thead><tr>{["Source Rows", "Target Rows", "Delta"].map(h => <th key={h}>{h}</th>)}</tr></thead>
                <tbody><tr>
                  <td>{r.row_count.source.toLocaleString()}</td>
                  <td>{r.row_count.target.toLocaleString()}</td>
                  <td>{r.row_count.delta.toLocaleString()}</td>
                </tr></tbody>
              </table>
            </DetailTable>

            <DetailTable title="PK Integrity" passed={r.pk_integrity.passed}>
              <table className="w-full nb-table">
                <thead><tr>{["Missing in Target", "Missing in Source", "Sample (missing in target)"].map(h => <th key={h}>{h}</th>)}</tr></thead>
                <tbody><tr>
                  <td>{r.pk_integrity.missing_in_target}</td>
                  <td>{r.pk_integrity.missing_in_source}</td>
                  <td className="font-mono text-xs">{r.pk_integrity.missing_in_target_sample.join(", ") || "—"}</td>
                </tr></tbody>
              </table>
            </DetailTable>

            <DetailTable title={`Aggregates — ${r.aggregates.column}`} passed={r.aggregates.passed}>
              <table className="w-full nb-table">
                <thead><tr>{["Metric", "Source", "Target", "Delta", ""].map(h => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {Object.entries(r.aggregates.checks).map(([metric, v]) => (
                    <tr key={metric}>
                      <td className="font-black uppercase text-xs">{metric.replace("_", " ")}</td>
                      <td>{v.source.toLocaleString()}</td>
                      <td>{v.target.toLocaleString()}</td>
                      <td>{v.delta.toLocaleString()}</td>
                      <td className="text-center">{check(v.passed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DetailTable>

            <DetailTable title="Null Rate" passed={r.null_rate.passed}>
              <table className="w-full nb-table">
                <thead><tr>{["Column", "Source Null %", "Target Null %", ""].map(h => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {Object.entries(r.null_rate.columns).map(([col, v]) => (
                    <tr key={col}>
                      <td className="font-mono text-xs">{col}</td>
                      <td>{(v.source_null_rate * 100).toFixed(2)}%</td>
                      <td>{(v.target_null_rate * 100).toFixed(2)}%</td>
                      <td className="text-center">{check(v.passed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DetailTable>

            <DetailTable title="Sample Rows — Source" passed={true}>
              {r.src_sample?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full nb-table">
                    <thead><tr>{Object.keys(r.src_sample[0]).map(k => <th key={k}>{k}</th>)}</tr></thead>
                    <tbody>
                      {r.src_sample.map((row, i) => (
                        <tr key={i}>{Object.values(row).map((v, j) => <td key={j} className="font-mono text-xs">{String(v ?? "")}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="px-3 py-2 text-sm font-bold" style={{ color: "var(--text-muted)" }}>No sample data</p>}
            </DetailTable>

            <DetailTable title="Sample Rows — Target" passed={true}>
              {r.tgt_sample?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full nb-table">
                    <thead><tr>{Object.keys(r.tgt_sample[0]).map(k => <th key={k}>{k}</th>)}</tr></thead>
                    <tbody>
                      {r.tgt_sample.map((row, i) => (
                        <tr key={i}>{Object.values(row).map((v, j) => <td key={j} className="font-mono text-xs">{String(v ?? "")}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="px-3 py-2 text-sm font-bold" style={{ color: "var(--text-muted)" }}>No sample data</p>}
            </DetailTable>

            <DetailTable title="Schema Comparison" passed={r.schema.passed}>
              {r.schema.passed ? (
                <p className="px-3 py-2 text-sm font-bold" style={{ color: "var(--success)" }}>Schemas match</p>
              ) : (
                <table className="w-full nb-table">
                  <thead><tr>{["Issue", "Detail"].map(h => <th key={h}>{h}</th>)}</tr></thead>
                  <tbody>
                    {r.schema.only_in_source.map(c => <tr key={`src-${c}`}><td>Only in source</td><td className="font-mono text-xs">{c}</td></tr>)}
                    {r.schema.only_in_target.map(c => <tr key={`tgt-${c}`}><td>Only in target</td><td className="font-mono text-xs">{c}</td></tr>)}
                    {r.schema.type_mismatches.map(m => (
                      <tr key={m.column}><td>Type mismatch — <span className="font-mono text-xs">{m.column}</span></td><td className="font-mono text-xs">{m.source_type} → {m.target_type}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </DetailTable>
          </div>
        );
      })()}
    </div>
  );
}

function DetailTable({ title, passed, children }: { title: string; passed: boolean; children: React.ReactNode }) {
  return (
    <div className="nb-card overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2.5" style={{ background: "var(--bg)", borderBottom: "2px solid var(--border)" }}>
        <span className="font-black text-base" style={{ color: passed ? "var(--success)" : "var(--danger)" }}>{passed ? "✓" : "✗"}</span>
        <span className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--text)" }}>{title}</span>
      </div>
      {children}
    </div>
  );
}
