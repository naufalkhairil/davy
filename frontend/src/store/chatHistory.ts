import { create } from "zustand";
import * as api from "../lib/api";

export interface ChatRun {
  id: string;
  run_at: string;
  runAt: string;
  question: string;
  srcConn: string;
  tgtConn: string;
  srcTable: string;
  tgtTable: string;
  srcSql: string;
  tgtSql: string;
  srcResults: Record<string, unknown>[];
  tgtResults: Record<string, unknown>[];
  srcError?: string;
  tgtError?: string;
  success: boolean;
  fixes: number;
}

interface ChatHistoryStore {
  runs: ChatRun[];
  fetch: () => Promise<void>;
  addRun: (run: Omit<ChatRun, "id" | "run_at" | "runAt">) => void;
}

function normalize(r: Record<string, unknown>): ChatRun {
  const runAt = (r.run_at || r.runAt || "") as string;
  return {
    id: r.id as string,
    run_at: runAt,
    runAt,
    question: (r.question || "") as string,
    srcConn: (r.src_conn || r.srcConn || "") as string,
    tgtConn: (r.tgt_conn || r.tgtConn || "") as string,
    srcTable: (r.src_table || r.srcTable || "") as string,
    tgtTable: (r.tgt_table || r.tgtTable || "") as string,
    srcSql: (r.src_sql || r.srcSql || "") as string,
    tgtSql: (r.tgt_sql || r.tgtSql || "") as string,
    srcResults: (r.src_results || r.srcResults || []) as Record<string, unknown>[],
    tgtResults: (r.tgt_results || r.tgtResults || []) as Record<string, unknown>[],
    srcError: (r.src_error || r.srcError || "") as string,
    tgtError: (r.tgt_error || r.tgtError || "") as string,
    success: (r.success || false) as boolean,
    fixes: (r.fixes || 0) as number,
  };
}

export const useChatHistoryStore = create<ChatHistoryStore>((set) => ({
  runs: [],
  fetch: async () => {
    try {
      const data = await api.listChatRuns();
      set({ runs: (data as Record<string, unknown>[]).map(normalize) });
    } catch { /* ignore */ }
  },
  addRun: (data) => {
    const run: ChatRun = {
      ...data,
      id: crypto.randomUUID(),
      run_at: new Date().toISOString(),
      runAt: new Date().toISOString(),
    };
    set(s => ({ runs: [run, ...s.runs] }));
    api.saveChatRun({
      id: run.id, run_at: run.run_at, question: run.question,
      src_conn: run.srcConn, tgt_conn: run.tgtConn,
      src_table: run.srcTable, tgt_table: run.tgtTable,
      src_sql: run.srcSql, tgt_sql: run.tgtSql,
      src_results: run.srcResults, tgt_results: run.tgtResults,
      src_error: run.srcError || "", tgt_error: run.tgtError || "",
      success: run.success, fixes: run.fixes,
    }).catch(() => {});
  },
}));
