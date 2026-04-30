export interface Connection {
  id: string;
  name: string;
  type: string;
  host: string;
  port: number | null;
  database: string;
  schema: string;
  username: string;
  timeout: number;
  service_account_json?: string;
  http_path?: string;
}

export interface ConnectionInput {
  name: string;
  type: string;
  host: string;
  port: number | null;
  database: string;
  schema_name: string;
  username: string;
  password: string;
  timeout: number;
  service_account_json?: string;
  http_path?: string;
}

export interface SchemaColumn {
  column_name: string;
  data_type: string;
  is_nullable: string;
}

export interface TablePair {
  src_conn_id: string;
  tgt_conn_id: string;
  src_table: string;
  tgt_table: string;
  pk_col: string;
  tgt_pk_col?: string;
  numeric_col: string;
  tgt_numeric_col?: string;
  date_col?: string;
  tgt_date_col?: string;
  date_start?: string;
  date_end?: string;
}

export interface ValidationResult {
  src_table: string;
  tgt_table: string;
  schema: { passed: boolean; only_in_source: string[]; only_in_target: string[]; type_mismatches: { column: string; source_type: string; target_type: string }[] };
  row_count: { passed: boolean; source: number; target: number; delta: number };
  pk_integrity: { passed: boolean; missing_in_target: number; missing_in_source: number; missing_in_target_sample: string[] };
  aggregates: { passed: boolean; column: string; checks: Record<string, { source: number; target: number; delta: number; passed: boolean }> };
  null_rate: { passed: boolean; columns: Record<string, { source_null_rate: number; target_null_rate: number; passed: boolean }> };
  src_sample: Record<string, unknown>[];
  tgt_sample: Record<string, unknown>[];
  passed: boolean;
  status: "passed" | "failed" | "no_data";
}

export interface ChatSideInfo {
  sql: string;
  row_count: number | null;
  estimated_bytes: number | null;
  db_type: string;
  error?: string;
  results: Record<string, unknown>[];
}

export interface ChatPreviewResponse {
  source: ChatSideInfo;
  target: ChatSideInfo;
}

export interface ChatExecuteResponse {
  source: ChatSideInfo;
  target: ChatSideInfo;
}