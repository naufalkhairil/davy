from internal.connector.base import BaseConnector
from internal.connector.postgresql import PostgreSQLConnector
from internal.connector.mysql import MySQLConnector
from internal.connector.databricks import DatabricksConnector
from internal.connector.bigquery import BigQueryConnector


def build_connector(conn_type: str, config: dict) -> BaseConnector:
    if conn_type == "postgresql":
        return PostgreSQLConnector(config)
    if conn_type == "mysql":
        return MySQLConnector(config)
    if conn_type == "databricks":
        return DatabricksConnector(config)
    if conn_type == "bigquery":
        return BigQueryConnector(config)
    raise ValueError(f"Unsupported connector type: {conn_type}")
