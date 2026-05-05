"""Storage layer - now backed by PostgreSQL via database module."""
import json
import psycopg2.extras
import database


def load_connections() -> list[dict]:
    conn = database.get_connection()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM connections ORDER BY created_at")
            rows = cur.fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def save_connection(c: dict):
    conn = database.get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO connections (id, name, type, host, port, database, schema_name, username, password, timeout, service_account_json, http_path)
                VALUES (%(id)s, %(name)s, %(type)s, %(host)s, %(port)s, %(database)s, %(schema_name)s, %(username)s, %(password)s, %(timeout)s, %(service_account_json)s, %(http_path)s)
                ON CONFLICT (id) DO UPDATE SET
                    name=EXCLUDED.name, type=EXCLUDED.type, host=EXCLUDED.host, port=EXCLUDED.port,
                    database=EXCLUDED.database, schema_name=EXCLUDED.schema_name, username=EXCLUDED.username,
                    password=EXCLUDED.password, timeout=EXCLUDED.timeout,
                    service_account_json=EXCLUDED.service_account_json, http_path=EXCLUDED.http_path
            """, c)
        conn.commit()
    finally:
        conn.close()


def delete_connection(conn_id: str):
    conn = database.get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM connections WHERE id = %s", (conn_id,))
        conn.commit()
    finally:
        conn.close()


def get_connection_by_id(conn_id: str) -> dict | None:
    conn = database.get_connection()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM connections WHERE id = %s", (conn_id,))
            row = cur.fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


# --- Validation Runs ---

def save_validation_run(run: dict):
    conn = database.get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO validation_runs (id, run_at, pairs, results, passed, pass_rate)
                VALUES (%(id)s, %(run_at)s, %(pairs)s, %(results)s, %(passed)s, %(pass_rate)s)
            """, {
                "id": run["id"],
                "run_at": run["run_at"],
                "pairs": json.dumps(run.get("pairs", [])),
                "results": json.dumps(run.get("results", [])),
                "passed": run["passed"],
                "pass_rate": run["pass_rate"],
            })
        conn.commit()
    finally:
        conn.close()


def load_validation_runs() -> list[dict]:
    conn = database.get_connection()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM validation_runs ORDER BY run_at DESC LIMIT 100")
            rows = cur.fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def delete_validation_run(run_id: str):
    conn = database.get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM validation_runs WHERE id = %s", (run_id,))
        conn.commit()
    finally:
        conn.close()


# --- Chat Runs ---

def save_chat_run(run: dict):
    conn = database.get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO chat_runs (id, run_at, question, src_conn, tgt_conn, src_table, tgt_table, src_sql, tgt_sql, src_results, tgt_results, src_error, tgt_error, success, fixes)
                VALUES (%(id)s, %(run_at)s, %(question)s, %(src_conn)s, %(tgt_conn)s, %(src_table)s, %(tgt_table)s, %(src_sql)s, %(tgt_sql)s, %(src_results)s, %(tgt_results)s, %(src_error)s, %(tgt_error)s, %(success)s, %(fixes)s)
            """, {
                "id": run["id"],
                "run_at": run["run_at"],
                "question": run.get("question", ""),
                "src_conn": run.get("src_conn", ""),
                "tgt_conn": run.get("tgt_conn", ""),
                "src_table": run.get("src_table", ""),
                "tgt_table": run.get("tgt_table", ""),
                "src_sql": run.get("src_sql", ""),
                "tgt_sql": run.get("tgt_sql", ""),
                "src_results": json.dumps(run.get("src_results", [])),
                "tgt_results": json.dumps(run.get("tgt_results", [])),
                "src_error": run.get("src_error", ""),
                "tgt_error": run.get("tgt_error", ""),
                "success": run.get("success", False),
                "fixes": run.get("fixes", 0),
            })
        conn.commit()
    finally:
        conn.close()


def load_chat_runs() -> list[dict]:
    conn = database.get_connection()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM chat_runs ORDER BY run_at DESC LIMIT 100")
            rows = cur.fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()
