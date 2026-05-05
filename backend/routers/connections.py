import uuid
from typing import Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from storage import load_connections, save_connection, delete_connection, get_connection_by_id
from connectors import get_connector

router = APIRouter(prefix="/connections", tags=["connections"])


class ConnectionIn(BaseModel):
    name: str
    type: str
    host: str = ""
    port: Optional[int] = None
    database: str = ""
    schema_name: str = ""
    username: str = ""
    password: str = ""
    timeout: int = 120
    service_account_json: str = ""
    http_path: str = ""


@router.get("")
def list_connections():
    return [_safe(c) for c in load_connections()]


@router.post("")
def create_connection(body: ConnectionIn):
    conn = body.model_dump()
    conn["id"] = str(uuid.uuid4())
    save_connection(conn)
    return _safe(conn)


@router.put("/{conn_id}")
def update_connection(conn_id: str, body: ConnectionIn):
    existing = get_connection_by_id(conn_id)
    if not existing:
        raise HTTPException(404, "Connection not found")
    updated = body.model_dump()
    updated["id"] = conn_id
    save_connection(updated)
    return _safe(updated)


@router.delete("/{conn_id}")
def delete_connection_endpoint(conn_id: str):
    delete_connection(conn_id)
    return {"ok": True}


@router.post("/test")
def test_connection_direct(body: ConnectionIn):
    conn = body.model_dump()
    conn["schema"] = conn.pop("schema_name")
    connector = get_connector(conn)
    try:
        return {"success": connector.test_connection()}
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        connector.close()


@router.post("/{conn_id}/test")
def test_connection(conn_id: str):
    conn = _get_by_id(conn_id)
    cfg = dict(conn)
    cfg["schema"] = cfg.pop("schema_name", cfg.get("schema", ""))
    connector = get_connector(cfg)
    try:
        return {"success": connector.test_connection()}
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        connector.close()


def _get_by_id(conn_id: str) -> dict:
    c = get_connection_by_id(conn_id)
    if not c:
        raise HTTPException(404, "Connection not found")
    return c


def _safe(c: dict) -> dict:
    out = {k: v for k, v in c.items() if k not in ("password", "created_at")}
    # Map schema_name to schema for frontend compatibility
    if "schema_name" in out:
        out["schema"] = out.pop("schema_name")
    return out
