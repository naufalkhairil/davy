import { useState } from "react";
import type { ValidationResult } from "../lib/types";

const badge = (r: ValidationResult) => {
  if (r.status === "no_data") return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400">No Data</span>;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${r.passed ? "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400"}`}>{r.passed ? "Passed" : "Failed"}</span>;
};

const check = (passed: boolean) => (
  <span className={`font-bold ${passed ? "text-green-500" : "text-red-500"}`}>{passed ? "✓" : "✗"}</span>
);

const th = "text-left py-2 px-3 text-xs font-medium text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700";
const td = "py-2 px-3 text-sm text-gray-700 dark:text-gray-300 border-b border-gray-100 dark:border-gray-700";

export default function ValidationResults({ results }: { results: ValidationResult[] }) {
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="w-full text-sm">
          <thead>
            <tr>
              {["Table Pair", "Schema", "Row Count", "PK Integrity", "Aggregates", "Null Rate", "Status", ""].map(h => (
                <th key={h} className={th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                <td className={`${td} font-medium text-gray-900 dark:text-gray-100`}>{r.src_table} → {r.tgt_table}</td>
                <td className={`${td} text-center`}>{check(r.schema.passed)}</td>
                <td className={`${td} text-center`}>{check(r.row_count.passed)}</td>
                <td className={`${td} text-center`}>{check(r.pk_integrity.passed)}</td>
                <td className={`${td} text-center`}>{check(r.aggregates.passed)}</td>
                <td className={`${td} text-center`}>{check(r.null_rate.passed)}</td>
                <td className={td}>{badge(r)}</td>
                <td className={td}>
                  <button onClick={() => setExpanded(expanded === i ? null : i)} className="text-xs text-blue-600 hover:underline whitespace-nowrap">
                    {expanded === i ? "Hide" : "Details"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Detail panel */}
      {expanded !== null && results[expanded] && (() => {
        const r = results[expanded];
        return (
          <div className="space-y-4">
            {/* Row Count */}
            <DetailTable title="Row Count" passed={r.row_count.passed}>
              <table className="w-full text-sm">
                <thead><tr>
                  {["Source Rows", "Target Rows", "Delta"].map(h => <th key={h} className={th}>{h}</th>)}
                </tr></thead>
                <tbody><tr>
                  <td className={td}>{r.row_count.source.toLocaleString()}</td>
                  <td className={td}>{r.row_count.target.toLocaleString()}</td>
                  <td className={td}>{r.row_count.delta.toLocaleString()}</td>
                </tr></tbody>
              </table>
            </DetailTable>

            {/* PK Integrity */}
            <DetailTable title="PK Integrity" passed={r.pk_integrity.passed}>
              <table className="w-full text-sm">
                <thead><tr>
                  {["Missing in Target", "Missing in Source", "Sample (missing in target)"].map(h => <th key={h} className={th}>{h}</th>)}
                </tr></thead>
                <tbody><tr>
                  <td className={td}>{r.pk_integrity.missing_in_target}</td>
                  <td className={td}>{r.pk_integrity.missing_in_source}</td>
                  <td className={`${td} font-mono text-xs`}>{r.pk_integrity.missing_in_target_sample.join(", ") || "—"}</td>
                </tr></tbody>
              </table>
            </DetailTable>

            {/* Aggregates */}
            <DetailTable title={`Aggregates — ${r.aggregates.column}`} passed={r.aggregates.passed}>
              <table className="w-full text-sm">
                <thead><tr>
                  {["Metric", "Source", "Target", "Delta", ""].map(h => <th key={h} className={th}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {Object.entries(r.aggregates.checks).map(([metric, v]) => (
                    <tr key={metric} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className={`${td} font-medium uppercase`}>{metric.replace("_", " ")}</td>
                      <td className={td}>{v.source.toLocaleString()}</td>
                      <td className={td}>{v.target.toLocaleString()}</td>
                      <td className={td}>{v.delta.toLocaleString()}</td>
                      <td className={`${td} text-center`}>{check(v.passed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DetailTable>

            {/* Null Rate */}
            <DetailTable title="Null Rate" passed={r.null_rate.passed}>
              <table className="w-full text-sm">
                <thead><tr>
                  {["Column", "Source Null %", "Target Null %", ""].map(h => <th key={h} className={th}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {Object.entries(r.null_rate.columns).map(([col, v]) => (
                    <tr key={col} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className={`${td} font-mono text-xs`}>{col}</td>
                      <td className={td}>{(v.source_null_rate * 100).toFixed(2)}%</td>
                      <td className={td}>{(v.target_null_rate * 100).toFixed(2)}%</td>
                      <td className={`${td} text-center`}>{check(v.passed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DetailTable>

            {/* Sample Rows */}
            <DetailTable title="Sample Rows — Source" passed={true}>
              {r.src_sample?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead><tr>
                      {Object.keys(r.src_sample[0]).map(k => <th key={k} className={th}>{k}</th>)}
                    </tr></thead>
                    <tbody>
                      {r.src_sample.map((row, i) => (
                        <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          {Object.values(row).map((v, j) => <td key={j} className={`${td} font-mono`}>{String(v ?? "")}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="px-3 py-2 text-sm text-gray-400">No sample data</p>}
            </DetailTable>

            <DetailTable title="Sample Rows — Target" passed={true}>
              {r.tgt_sample?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead><tr>
                      {Object.keys(r.tgt_sample[0]).map(k => <th key={k} className={th}>{k}</th>)}
                    </tr></thead>
                    <tbody>
                      {r.tgt_sample.map((row, i) => (
                        <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          {Object.values(row).map((v, j) => <td key={j} className={`${td} font-mono`}>{String(v ?? "")}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="px-3 py-2 text-sm text-gray-400">No sample data</p>}
            </DetailTable>
            <DetailTable title="Schema Comparison" passed={r.schema.passed}>
              {r.schema.passed ? (
                <p className="px-3 py-2 text-sm text-green-600 dark:text-green-400">Schemas match</p>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr>
                    {["Issue", "Detail"].map(h => <th key={h} className={th}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {r.schema.only_in_source.map(c => (
                      <tr key={`src-${c}`}><td className={td}>Only in source</td><td className={`${td} font-mono text-xs`}>{c}</td></tr>
                    ))}
                    {r.schema.only_in_target.map(c => (
                      <tr key={`tgt-${c}`}><td className={td}>Only in target</td><td className={`${td} font-mono text-xs`}>{c}</td></tr>
                    ))}
                    {r.schema.type_mismatches.map(m => (
                      <tr key={m.column}><td className={td}>Type mismatch — <span className="font-mono text-xs">{m.column}</span></td><td className={`${td} font-mono text-xs`}>{m.source_type} → {m.target_type}</td></tr>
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
    <div className="rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        {check(passed)}
        <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">{title}</span>
      </div>
      {children}
    </div>
  );
}
