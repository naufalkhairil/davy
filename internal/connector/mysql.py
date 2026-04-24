import mysql.connector
from .base import BaseConnector


class MySQLConnector(BaseConnector):
    def __init__(self, config: dict):
        self._config = config

    def fetch_snapshot(self, table, partition_col, pk_col, amount_col, date) -> dict:
        # Use only the last segment — MySQL doesn't support 3-part qualified names
        table = table.split('.')[-1]
        query = f"""
            SELECT
                COUNT(*)                                              AS row_count,
                COUNT(DISTINCT {pk_col})                              AS distinct_keys,
                SUM({amount_col})                                     AS total_amount,
                MIN({partition_col})                                  AS min_date,
                MAX({partition_col})                                  AS max_date,
                SUM(CASE WHEN {amount_col} IS NULL THEN 1 ELSE 0 END) AS null_count
            FROM {table}
            WHERE {partition_col} = %s
        """
        conn = mysql.connector.connect(
            host=self._config["host"],
            port=self._config.get("port", 3306),
            user=self._config["user"],
            password=self._config["password"],
            database=self._config["database"],
            ssl_disabled=True,
        )
        try:
            cur = conn.cursor()
            cur.execute(query, (date,))
            row = cur.fetchone()
            cols = [d[0] for d in cur.description]
            return dict(zip(cols, row))
        finally:
            conn.close()
