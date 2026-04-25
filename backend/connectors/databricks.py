from databricks import sql
from .base import BaseConnector


class DatabricksConnector(BaseConnector):
    def __init__(self, config: dict):
        self.config = config
        self._conn = None

    def _connect(self):
        if not self._conn:
            self._conn = sql.connect(
                server_hostname=self.config["host"],
                http_path=self.config.get("http_path", ""),
                access_token=self.config.get("username", ""),
            )
            # Set default catalog and schema so bare table names resolve correctly
            database = self.config.get("database", "")
            schema = self.config.get("schema", "default")
            with self._conn.cursor() as cur:
                if database:
                    cur.execute(f"USE CATALOG `{database}`")
                if schema:
                    cur.execute(f"USE SCHEMA `{schema}`")

    def test_connection(self) -> bool:
        self._connect()
        with self._conn.cursor() as cur:
            cur.execute("SELECT 1")
        return True

    def list_tables(self) -> list[str]:
        schema = self.config.get("schema", "default")
        database = self.config.get("database", "")
        rows = self.execute_query(f"SHOW TABLES IN {database}.{schema}" if database else f"SHOW TABLES IN {schema}")
        return [r.get("tableName") or r.get("table_name") or list(r.values())[0] for r in rows]

    def fetch_schema(self, table: str) -> list[dict]:
        schema = self.config.get("schema", "default")
        database = self.config.get("database", "")
        full = f"{database}.{schema}.{table}" if database else f"{schema}.{table}"
        rows = self.execute_query(f"DESCRIBE TABLE {full}")
        return [
            {"column_name": r["col_name"], "data_type": r["data_type"], "is_nullable": "YES"}
            for r in rows if r.get("col_name") and not r["col_name"].startswith("#")
        ]

    def execute_query(self, sql_str: str) -> list[dict]:
        self._connect()
        with self._conn.cursor() as cur:
            cur.execute(sql_str)
            cols = [d[0] for d in cur.description]
            return [dict(zip(cols, row)) for row in cur.fetchall()]

    def close(self):
        if self._conn:
            self._conn.close()
            self._conn = None
