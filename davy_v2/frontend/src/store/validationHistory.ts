import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ValidationResult } from "../lib/types";

export interface ValidationRun {
  id: string;
  runAt: string;
  results: ValidationResult[];
  passed: boolean;
  passRate: number;
}

interface HistoryStore {
  runs: ValidationRun[];
  addRun: (results: ValidationResult[]) => void;
  removeRun: (id: string) => void;
}

export const useHistoryStore = create<HistoryStore>()(
  persist(
    (set) => ({
      runs: [],
      addRun: (results) => {
        const checks = results.flatMap(r => [r.schema.passed, r.row_count.passed, r.pk_integrity.passed, r.aggregates.passed, r.null_rate.passed]);
        const passRate = checks.length ? Math.round((checks.filter(Boolean).length / checks.length) * 100) : 0;
        const run: ValidationRun = {
          id: crypto.randomUUID(),
          runAt: new Date().toISOString(),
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
