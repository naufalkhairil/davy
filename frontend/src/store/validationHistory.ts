import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ValidationResult, TablePair } from "../lib/types";

export interface ValidationRun {
  id: string;
  runAt: string;
  pairs: TablePair[];
  results: ValidationResult[];
  passed: boolean;
  passRate: number;
}

interface HistoryStore {
  runs: ValidationRun[];
  addRun: (results: ValidationResult[], pairs?: TablePair[]) => void;
  removeRun: (id: string) => void;
}

export const useHistoryStore = create<HistoryStore>()(
  persist(
    (set) => ({
      runs: [],
      addRun: (results, pairs = []) => {
        const checks = results.flatMap(r => [r.schema.passed, r.row_count.passed, r.pk_integrity.passed, r.aggregates.passed, r.null_rate.passed]);
        const passRate = checks.length ? Math.round((checks.filter(Boolean).length / checks.length) * 100) : 0;
        const run: ValidationRun = {
          id: crypto.randomUUID(),
          runAt: new Date().toISOString(),
          pairs,
          results,
          passed: results.every(r => r.passed),
          passRate,
        };
        set(s => ({ runs: [run, ...s.runs] }));
      },
      removeRun: (id) => set(s => ({ runs: s.runs.filter(r => r.id !== id) })),
    }),
    { name: "davy-validation-history" }
  )
);
