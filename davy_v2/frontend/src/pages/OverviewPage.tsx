import { useNavigate } from "react-router-dom";
import { useHistoryStore } from "../store/validationHistory";

const statusBadge = (passed: boolean) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${passed ? "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400"}`}>
    {passed ? "Passed" : "Failed"}
  </span>
);

const STAT_ICONS = [
  // Total Runs — play circle
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg>,
  // Table Pairs — layers
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>,
  // Issues — alert triangle
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  // Pass Rate — shield check
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>,
];

export default function OverviewPage() {
  const { runs } = useHistoryStore();
  const navigate = useNavigate();

  const totalRuns = runs.length;
  const totalPairs = runs.reduce((s, r) => s + r.results.length, 0);
  const totalFailed = runs.reduce((s, r) => s + r.results.filter(x => !x.passed).length, 0);
  const avgPassRate = totalRuns ? Math.round(runs.reduce((s, r) => s + r.passRate, 0) / totalRuns) : 0;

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
          <div key={label} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0">
              {STAT_ICONS[i]}
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-gray-100">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Recent validations */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Recent Validations</h2>
        </div>
        {runs.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-400">No validations run yet. Go to Validations to get started.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
                {["Run At", "Table Pairs", "Pass Rate", "Status"].map(h => (
                  <th key={h} className="text-left px-5 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {runs.slice(0, 10).map(run => (
                <tr
                  key={run.id}
                  onClick={() => navigate(`/run/${run.id}`)}
                  className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                >
                  <td className="px-5 py-3.5 text-gray-700 dark:text-gray-300">{new Date(run.runAt).toLocaleString()}</td>
                  <td className="px-5 py-3.5 text-gray-700 dark:text-gray-300">{run.results.map(r => `${r.src_table} → ${r.tgt_table}`).join(", ")}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${run.passRate >= 90 ? "bg-green-500" : run.passRate >= 70 ? "bg-yellow-400" : "bg-red-500"}`} style={{ width: `${run.passRate}%` }} />
                      </div>
                      <span className="text-gray-700 dark:text-gray-300">{run.passRate}%</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">{statusBadge(run.passed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

    </div>
  );
}
