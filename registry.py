import psycopg2
import os


def get_connection():
    return psycopg2.connect(os.environ["REGISTRY_DSN"])


def lookup(name: str) -> dict:
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT type, config FROM connections WHERE name = %s", (name,))
            row = cur.fetchone()
            if not row:
                raise ValueError(f"Connection '{name}' not found in registry")
            return {"type": row[0], "config": row[1]}
