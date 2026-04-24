from google.cloud import bigquery
from google.oauth2 import service_account
from .base import BaseConnector


class BigQueryConnector(BaseConnector):
    def __init__(self, config: dict):
        self._dataset = config["dataset"]
        creds = service_account.Credentials.from_service_account_info(
            config["credentials_json"]
        )
        self._client = bigquery.Client(project=config["project"], credentials=creds)

    def fetch_snapshot(self, table, partition_col, pk_col, amount_col, date) -> dict:
        full_table = table if '.' in table else f"{self._dataset}.{table}"
        query = f"""
            SELECT
                COUNT(*)                                              AS row_count,
                COUNT(DISTINCT {pk_col})                              AS distinct_keys,
                SUM({amount_col})                                     AS total_amount,
                MIN({partition_col})                                  AS min_date,
                MAX({partition_col})                                  AS max_date,
                SUM(CASE WHEN {amount_col} IS NULL THEN 1 ELSE 0 END) AS null_count
            FROM `{full_table}`
            WHERE {partition_col} = '{date}'
        """
        row = list(self._client.query(query).result())[0]
        return dict(row.items())
