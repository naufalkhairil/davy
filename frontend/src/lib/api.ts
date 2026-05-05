import axios from "axios";
import type { Connection, ConnectionInput, SchemaColumn, TablePair, ValidationResult, ChatPreviewResponse, ChatExecuteResponse, ChatSideInfo } from "./types";

const api = axios.create({ baseURL: "http://localhost:8000" });

export const listConnections = () => api.get<Connection[]>("/connections").then(r => r.data);
export const createConnection = (c: ConnectionInput) => api.post<Connection>("/connections", c).then(r => r.data);
export const updateConnection = (id: string, c: ConnectionInput) => api.put<Connection>(`/connections/${id}`, c).then(r => r.data);
export const deleteConnection = (id: string) => api.delete(`/connections/${id}`);
export const testConnection = (id: string) => api.post<{ success: boolean; error?: string }>(`/connections/${id}/test`).then(r => r.data);
export const testConnectionDirect = (c: ConnectionInput) => api.post<{ success: boolean; error?: string }>("/connections/test", c).then(r => r.data);
export const listTables = (id: string) => api.get<{ tables: string[] }>(`/connections/${id}/tables`).then(r => r.data.tables);
export const fetchSchema = (id: string, table: string) => api.get<{ schema: SchemaColumn[] }>(`/connections/${id}/tables/${table}/schema`).then(r => r.data.schema);
export const runValidation = (
  pairs: TablePair[],
  onProgress?: (pct: number, pair: string, step: string, side: "src" | "tgt") => void,
): Promise<ValidationResult[]> =>
  new Promise((resolve, reject) => {
    fetch("http://localhost:8000/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pairs }),
    }).then(res => {
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const read = (): void => {
        reader.read().then(({ done, value }) => {
          if (done) { reject(new Error("Stream ended without results")); return; }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop()!;
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = JSON.parse(line.slice(6));
            if (data.progress && onProgress) onProgress(data.progress, data.pair, data.step, data.side ?? "src");
            if (data.results) { resolve(data.results); return; }
            if (data.error) { reject(new Error(data.error)); return; }
          }
          read();
        });
      };
      read();
    }).catch(reject);
  });
export const generateReport = (results: ValidationResult[]) => api.post<string>("/report", { results }, { responseType: "text" }).then(r => r.data);
export const chatPreview = (question: string, src_connection_id: string, src_table: string, tgt_connection_id: string, tgt_table: string) =>
  api.post<ChatPreviewResponse>("/chat/preview", { question, src_connection_id, src_table, tgt_connection_id, tgt_table }).then(r => r.data);
export const chatPreviewOne = (question: string, connection_id: string, table: string) =>
  api.post<ChatSideInfo>("/chat/preview/one", { question, connection_id, table }).then(r => r.data);
export const chatExecuteOne = (sql: string, connection_id: string) =>
  api.post<ChatSideInfo>("/chat/execute/one", { sql, connection_id }).then(r => r.data);
export const chatExecute = (src_sql: string, src_connection_id: string, tgt_sql: string, tgt_connection_id: string) =>
  api.post<ChatExecuteResponse>("/chat/execute", { src_sql, src_connection_id, tgt_sql, tgt_connection_id }).then(r => r.data);
export const chatFix = (p: { question: string; src_connection_id: string; src_table: string; src_failed_sql: string; src_error: string; tgt_connection_id: string; tgt_table: string; tgt_failed_sql: string; tgt_error: string }) =>
  api.post<ChatExecuteResponse>("/chat/fix", p).then(r => r.data);
export const chatStatus = () => api.get<{ enabled: boolean; reason: string | null }>("/chat/status").then(r => r.data);

// Setup
export const setupStatus = () => api.get<{ configured: boolean }>("/setup/status").then(r => r.data);
export const setupTest = (dsn: string) => api.post<{ success: boolean; error?: string }>("/setup/test", { dsn }).then(r => r.data);
export const setupSave = (dsn: string) => api.post<{ success: boolean }>("/setup", { dsn }).then(r => r.data);

// History
export const listValidationRuns = () => api.get("/history/validations").then(r => r.data);
export const saveValidationRun = (run: unknown) => api.post("/history/validations", run).then(r => r.data);
export const deleteValidationRun = (id: string) => api.delete(`/history/validations/${id}`).then(r => r.data);
export const listChatRuns = () => api.get("/history/chats").then(r => r.data);
export const saveChatRun = (run: unknown) => api.post("/history/chats", run).then(r => r.data);