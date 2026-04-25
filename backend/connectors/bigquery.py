import json
from google.cloud import bigquery
from google.oauth2 import service_account
from .base import BaseConnector


class BigQueryConnector(BaseConnector):
    def __init__(self, config: dict):
        self.config = config
        self._client = None

    def _connect(self):
        if not self._client:
            sa_json = self.config.get("service_account_json", "")
            project = self.config["database"]
            dataset = self.config.get("schema", "")
            if sa_json:
                info = json.loads(sa_json)
                creds = service_account.Credentials.from_service_account_info(
                    info, scopes=["https://www.googleapis.com/auth/bigquery"]
                )
                self._client = bigquery.Client(project=project, credentials=creds)
            else:
                self._client = bigquery.Client(project=project)
            # Set default dataset so bare table names resolve to project.dataset.table
            self._client.default_query_job_config = bigquery.QueryJobConfig(
                default_dataset=f"{project}.{dataset}"
            )

    def test_connection(self) -> bool:
        self._connect()
        list(self._client.list_datasets(max_results=1))
        return True

    def list_tables(self) -> list[str]:
        self._connect()
        dataset = self.config.get("schema", "")
        tables = self._client.list_tables(f"{self.config['database']}.{dataset}")
        return [t.table_id for t in tables]

    def fetch_schema(self, table: str) -> list[dict]:
        self._connect()
        dataset = self.config.get("schema", "")
        ref = self._client.get_table(f"{self.config['database']}.{dataset}.{table}")
        return [
            {"column_name": f.name, "data_type": f.field_type, "is_nullable": "YES" if f.is_nullable else "NO"}
            for f in ref.schema
        ]

    def execute_query(self, sql: str) -> list[dict]:
        self._connect()
        return [dict(row) for row in self._client.query(sql).result()]

    def close(self):
        if self._client:
            self._client.close()
            self._client = None
