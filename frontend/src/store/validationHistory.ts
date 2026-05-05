import { create } from "zustand";
import type { ValidationResult, TablePair } from "../lib/types";
import * as api from "../lib/api";

export interface ValidationRun {
  id: string;
  run_at: string;
  runAt: string;
  pairs: TablePair[];
  results: ValidationResult[];
  passed: boolean;
  pass_rate: number;
  passRate: number;
}

interface HistoryStore {
  runs: ValidationRun[];
  loading: boolean;
  fetch: () => Promise<void>;
  addRun: (results: ValidationResult[], pairs?: TablePair[]) => void;
  removeRun: (id: string) => void;
}

function normalize(r: Record<string, unknown>): ValidationRun {
  const run_at = (r.run_at || r.runAt || "") as string;
  const pass_rate = (r.pass_rate ?? r.passRate ?? 0) as number;
  return {
    id: r.id as string,
    run_at,
    runAt: run_at,
    pairs: (r.pairs || []) as TablePair[],
    results: (r.results || []) as ValidationResult[],
    passed: (r.passed || false) as boolean,
    pass_rate,
    passRate: pass_rate,
  };
}

export const useHistoryStore = create<HistoryStore>((set) => ({
  runs: [],
  loading: false,
  fetch: async () => {
    set({ loading: true });
    try {
      const data = await api.listValidationRuns();
      set({ runs: (data as Record<string, unknown>[]).map(normalize), loading: false });
    } catch {
      set({ loading: false });
    }
  },
  addRun: (results, pairs = []) => {
    const checks = results.flatMap(r => [r.schema.passed, r.row_count.passed, r.pk_integrity.passed, r.aggregates.passed, r.null_rate.passed]);
    const passRate = checks.length ? Math.round((checks.filter(Boolean).length / checks.length) * 100) : 0;
    const run: ValidationRun = {
      id: crypto.randomUUID(),
      run_at: new Date().toISOString(),
      pairs,
      results,
      passed: results.every(r => r.passed),
      pass_rate: passRate,
      runAt: new Date().toISOString(),
      passRate,
    };
    set(s => ({ runs: [run, ...s.runs] }));
    api.saveValidationRun(run).catch(() => {});
  },
  removeRun: (id) => {
    set(s => ({ runs: s.runs.filter(r => r.id !== id) }));
    api.deleteValidationRun(id).catch(() => {});
  },
}));
