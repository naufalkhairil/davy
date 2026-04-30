import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface ChatRun {
  id: string;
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
  addRun: (run: Omit<ChatRun, "id" | "runAt">) => void;
}

export const useChatHistoryStore = create<ChatHistoryStore>()(
  persist(
    (set) => ({
      runs: [],
      addRun: (data) => {
        const run: ChatRun = { ...data, id: crypto.randomUUID(), runAt: new Date().toISOString() };
        set(s => ({ runs: [run, ...s.runs] }));
      },
    }),
    { name: "davy-chat-history" }
  )
);
