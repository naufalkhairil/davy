from databricks import sql
from .base import BaseConnector


class DatabricksConnector(BaseConnector):
    def __init__(self, config: dict):
        self._config = config

    def fetch_snapshot(self, table, partition_col, pk_col, amount_col, date) -> dict:
        query = f"""
            SELECT
                COUNT(*)                                              AS row_count,
                COUNT(DISTINCT {pk_col})                              AS distinct_keys,
                SUM({amount_col})                                     AS total_amount,
                MIN({partition_col})                                  AS min_date,
                MAX({partition_col})                                  AS max_date,
                SUM(CASE WHEN {amount_col} IS NULL THEN 1 ELSE 0 END) AS null_count
            FROM {table}
            WHERE {partition_col} = '{date}'
        """
        with sql.connect(
            server_hostname=self._config["host"],
            http_path=self._config["http_path"],
            access_token=self._config["token"],
        ) as conn:
            with conn.cursor() as cur:
                cur.execute(query)
                row = cur.fetchone()
                cols = [d[0] for d in cur.description]
                return dict(zip(cols, row))
