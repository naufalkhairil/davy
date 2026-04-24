import { useParams, useNavigate } from "react-router-dom";
import { useHistoryStore } from "../store/validationHistory";
import ValidationResults from "../components/ValidationResults";

export default function RunDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { runs } = useHistoryStore();
  const navigate = useNavigate();
  const run = runs.find(r => r.id === id);

  if (!run) return (
    <div className="text-center py-16 text-gray-400">
      <p className="mb-4">Run not found.</p>
      <button onClick={() => navigate("/")} className="text-blue-600 hover:underline text-sm">← Back to Overview</button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate("/")} className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 flex items-center gap-1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4"><polyline points="15 18 9 12 15 6"/></svg>
          Overview
        </button>
        <span className="text-gray-300 dark:text-gray-600">|</span>
        <span className="text-sm text-gray-500 dark:text-gray-400">{new Date(run.runAt).toLocaleString()}</span>
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${run.passed ? "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400"}`}>
          {run.passed ? "Passed" : "Failed"}
        </span>
      </div>
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
        <ValidationResults results={run.results} />
      </div>
    </div>
  );
}
