import psycopg2
from .base import BaseConnector


class PostgreSQLConnector(BaseConnector):
    def __init__(self, config: dict):
        if "dsn" in config:
            self._dsn = config["dsn"]
        else:
            self._dsn = "postgresql://{user}:{password}@{host}:{port}/{database}".format(**config)

    def fetch_snapshot(self, table, partition_col, pk_col, amount_col, date) -> dict:
        # Use only the last segment — PostgreSQL doesn't support cross-database references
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
        with psycopg2.connect(self._dsn) as conn:
            with conn.cursor() as cur:
                cur.execute(query, (date,))
                row = cur.fetchone()
                cols = [d[0] for d in cur.description]
                return dict(zip(cols, row))
