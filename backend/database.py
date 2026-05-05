"""
Davy main database module.
Manages the PostgreSQL connection used to persist connections, validation history, etc.
The DB connection string is stored in a local .davy_db.json config file.
"""
import json
import os
import psycopg2
import psycopg2.extras

CONFIG_FILE = os.environ.get("DAVY_DB_CONFIG", ".davy_db.json")

_pool = None


def _load_config() -> dict | None:
    if not os.path.exists(CONFIG_FILE):
        return None
    with open(CONFIG_FILE) as f:
        return json.load(f)


def _save_config(cfg: dict):
    with open(CONFIG_FILE, "w") as f:
        json.dump(cfg, f)


def is_configured() -> bool:
    return _load_config() is not None


def get_connection():
    cfg = _load_config()
    if not cfg:
        raise RuntimeError("Database not configured")
    return psycopg2.connect(cfg["dsn"])


def setup(dsn: str) -> bool:
    """Test connection and run migrations. Returns True on success."""
    conn = psycopg2.connect(dsn)
    try:
        _run_migrations(conn)
        _save_config({"dsn": dsn})
        return True
    finally:
        conn.close()


def test_dsn(dsn: str) -> tuple[bool, str | None]:
    try:
        conn = psycopg2.connect(dsn, connect_timeout=5)
        conn.close()
        return True, None
    except Exception as e:
        return False, str(e)


def _run_migrations(conn):
    with conn.cursor() as cur:
        cur.execute("""
            CREATE TABLE IF NOT EXISTS connections (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                type TEXT NOT NULL,
                host TEXT DEFAULT '',
                port INTEGER,
                database TEXT DEFAULT '',
                schema_name TEXT DEFAULT '',
                username TEXT DEFAULT '',
                password TEXT DEFAULT '',
                timeout INTEGER DEFAULT 120,
                service_account_json TEXT DEFAULT '',
                http_path TEXT DEFAULT '',
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS validation_runs (
                id TEXT PRIMARY KEY,
                run_at TIMESTAMPTZ DEFAULT NOW(),
                pairs JSONB NOT NULL DEFAULT '[]',
                results JSONB NOT NULL DEFAULT '[]',
                passed BOOLEAN NOT NULL DEFAULT FALSE,
                pass_rate INTEGER NOT NULL DEFAULT 0
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS chat_runs (
                id TEXT PRIMARY KEY,
                run_at TIMESTAMPTZ DEFAULT NOW(),
                question TEXT NOT NULL,
                src_conn TEXT DEFAULT '',
                tgt_conn TEXT DEFAULT '',
                src_table TEXT DEFAULT '',
                tgt_table TEXT DEFAULT '',
                src_sql TEXT DEFAULT '',
                tgt_sql TEXT DEFAULT '',
                src_results JSONB DEFAULT '[]',
                tgt_results JSONB DEFAULT '[]',
                src_error TEXT DEFAULT '',
                tgt_error TEXT DEFAULT '',
                success BOOLEAN DEFAULT FALSE,
                fixes INTEGER DEFAULT 0
            )
        """)
    conn.commit()
