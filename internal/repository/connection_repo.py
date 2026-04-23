import json
import psycopg2


class ConnectionRepository:
    def __init__(self, dsn: str):
        self._dsn = dsn

    def get(self, name: str) -> dict:
        with psycopg2.connect(self._dsn) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT type, config FROM connections WHERE name = %s", (name,))
                row = cur.fetchone()
                if not row:
                    raise ValueError(f"Connection '{name}' not found")
                return {"type": row[0], "config": row[1]}

    def add(self, name: str, conn_type: str, config: dict):
        with psycopg2.connect(self._dsn) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO connections (name, type, config) VALUES (%s, %s, %s)",
                    (name, conn_type, json.dumps(config)),
                )
            conn.commit()

    def list(self) -> list[dict]:
        with psycopg2.connect(self._dsn) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT name, type, created_at FROM connections ORDER BY name")
                rows = cur.fetchall()
                return [{"name": r[0], "type": r[1], "created_at": r[2]} for r in rows]

    def delete(self, name: str):
        with psycopg2.connect(self._dsn) as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM connections WHERE name = %s RETURNING name", (name,))
                if not cur.fetchone():
                    raise ValueError(f"Connection '{name}' not found")
            conn.commit()
