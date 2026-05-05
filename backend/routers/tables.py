from fastapi import APIRouter, HTTPException
from storage import get_connection_by_id
from connectors import get_connector

router = APIRouter(tags=["tables"])


def _get_conn(conn_id: str) -> dict:
    c = get_connection_by_id(conn_id)
    if not c:
        raise HTTPException(404, "Connection not found")
    cfg = dict(c)
    cfg["schema"] = cfg.pop("schema_name", cfg.get("schema", ""))
    return cfg


@router.get("/connections/{conn_id}/tables")
def list_tables(conn_id: str):
    config = _get_conn(conn_id)
    connector = get_connector(config)
    try:
        return {"tables": connector.list_tables()}
    finally:
        connector.close()


@router.get("/connections/{conn_id}/tables/{table}/schema")
def fetch_schema(conn_id: str, table: str):
    config = _get_conn(conn_id)
    connector = get_connector(config)
    try:
        return {"schema": connector.fetch_schema(table)}
    finally:
        connector.close()
