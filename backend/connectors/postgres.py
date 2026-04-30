import psycopg2
import psycopg2.extras
from .base import BaseConnector


class PostgresConnector(BaseConnector):
    def __init__(self, config: dict):
        self.config = config
        self._conn = None

    def _connect(self):
        if not self._conn or self._conn.closed:
            self._conn = psycopg2.connect(
                host=self.config["host"],
                port=int(self.config.get("port", 5432)),
                dbname=self.config["database"],
                user=self.config["username"],
                password=self.config["password"],
                connect_timeout=int(self.config.get("timeout", 120)),
                options=f"-c search_path={self.config.get('schema', 'public')}",
            )

    def test_connection(self) -> bool:
        self._connect()
        return not self._conn.closed

    def list_tables(self) -> list[str]:
        schema = self.config.get("schema", "public")
        rows = self.execute_query(
            f"SELECT tablename FROM pg_tables WHERE schemaname='{schema}'"
        )
        return [r["tablename"] for r in rows]

    def fetch_schema(self, table: str) -> list[dict]:
        schema = self.config.get("schema", "public")
        return self.execute_query(
            f"SELECT column_name, data_type, is_nullable FROM information_schema.columns "
            f"WHERE table_schema='{schema}' AND table_name='{table}' "
            f"ORDER BY ordinal_position"
        )

    def execute_query(self, sql: str) -> list[dict]:
        self._connect()
        with self._conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(sql)
            return [dict(r) for r in cur.fetchall()]

    def close(self):
        if self._conn:
            self._conn.close()
