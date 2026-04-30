from .mysql import MySQLConnector
from .postgres import PostgresConnector
from .bigquery import BigQueryConnector
from .databricks import DatabricksConnector


def get_connector(config: dict):
    db_type = config["type"]
    if db_type == "mysql":
        return MySQLConnector(config)
    if db_type == "postgres":
        return PostgresConnector(config)
    if db_type == "bigquery":
        return BigQueryConnector(config)
    if db_type == "databricks":
        return DatabricksConnector(config)
    raise ValueError(f"Unsupported connector type: {db_type}")
