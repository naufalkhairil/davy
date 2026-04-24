import { useState } from "react";
import { useHistoryStore } from "../store/validationHistory";
import ValidationResults from "../components/ValidationResults";
import * as api from "../lib/api";

const statusBadge = (passed: boolean) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${passed ? "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400"}`}>
    {passed ? "Passed" : "Failed"}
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
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-8 text-center text-sm text-gray-400">
          No reports yet. Run a validation to generate reports.
        </div>
      ) : (
        runs.map(run => (
          <div key={run.id} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4">
              <div className="flex items-center gap-4">
                {statusBadge(run.passed)}
                <span className="text-sm text-gray-700 dark:text-gray-300">{new Date(run.runAt).toLocaleString()}</span>
                <span className="text-xs text-gray-400">{run.results.length} pair{run.results.length !== 1 ? "s" : ""} · {run.passRate}% pass rate</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setExpanded(expanded === run.id ? null : run.id)} className="text-xs text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  {expanded === run.id ? "Hide" : "View"}
                </button>
                <button onClick={() => download(run.id)} className="text-xs text-blue-600 border border-blue-100 dark:border-blue-900 px-3 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors">
                  📄 Download
                </button>
                <button onClick={() => removeRun(run.id)} className="text-xs text-red-600 border border-red-100 dark:border-red-900 px-3 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                  Delete
                </button>
              </div>
            </div>
            {expanded === run.id && (
              <div className="border-t border-gray-100 dark:border-gray-700 p-5">
                <ValidationResults results={run.results} />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
