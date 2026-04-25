import axios from "axios";
import type { Connection, ConnectionInput, SchemaColumn, TablePair, ValidationResult } from "./types";

const api = axios.create({ baseURL: "http://localhost:8000" });

export const listConnections = () => api.get<Connection[]>("/connections").then(r => r.data);
export const createConnection = (c: ConnectionInput) => api.post<Connection>("/connections", c).then(r => r.data);
export const updateConnection = (id: string, c: ConnectionInput) => api.put<Connection>(`/connections/${id}`, c).then(r => r.data);
export const deleteConnection = (id: string) => api.delete(`/connections/${id}`);
export const testConnection = (id: string) => api.post<{ success: boolean; error?: string }>(`/connections/${id}/test`).then(r => r.data);
export const listTables = (id: string) => api.get<{ tables: string[] }>(`/connections/${id}/tables`).then(r => r.data.tables);
export const fetchSchema = (id: string, table: string) => api.get<{ schema: SchemaColumn[] }>(`/connections/${id}/tables/${table}/schema`).then(r => r.data.schema);
export const runValidation = (pairs: TablePair[]) => api.post<{ results: ValidationResult[] }>("/validate", { pairs }).then(r => r.data.results);
export const generateReport = (results: ValidationResult[]) => api.post<string>("/report", { results }, { responseType: "text" }).then(r => r.data);
