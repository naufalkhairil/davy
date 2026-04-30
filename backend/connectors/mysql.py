import mysql.connector
from .base import BaseConnector


class MySQLConnector(BaseConnector):
    def __init__(self, config: dict):
        self.config = config
        self._conn = None

    def _connect(self):
        if not self._conn or not self._conn.is_connected():
            self._conn = mysql.connector.connect(
                host=self.config["host"],
                port=int(self.config.get("port", 3306)),
                database=self.config["database"],
                user=self.config["username"],
                password=self.config["password"],
                connection_timeout=int(self.config.get("timeout", 120)),
            )

    def test_connection(self) -> bool:
        self._connect()
        return self._conn.is_connected()

    def list_tables(self) -> list[str]:
        rows = self.execute_query("SHOW TABLES")
        return [list(r.values())[0] for r in rows]

    def fetch_schema(self, table: str) -> list[dict]:
        schema = self.config.get("schema") or self.config["database"]
        return self.execute_query(
            f"SELECT COLUMN_NAME as column_name, DATA_TYPE as data_type, "
            f"IS_NULLABLE as is_nullable FROM information_schema.COLUMNS "
            f"WHERE TABLE_SCHEMA='{schema}' AND TABLE_NAME='{table}' "
            f"ORDER BY ORDINAL_POSITION"
        )

    def execute_query(self, sql: str) -> list[dict]:
        self._connect()
        cursor = self._conn.cursor(dictionary=True)
        cursor.execute(sql)
        rows = cursor.fetchall()
        cursor.close()
        return rows

    def close(self):
        if self._conn:
            self._conn.close()
