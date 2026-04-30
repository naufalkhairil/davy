import uuid
from typing import Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from storage import load_connections, save_connections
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
    conns = load_connections()
    conn = body.model_dump()
    conn["id"] = str(uuid.uuid4())
    conn["schema"] = conn.pop("schema_name")
    conns.append(conn)
    save_connections(conns)
    return _safe(conn)


@router.put("/{conn_id}")
def update_connection(conn_id: str, body: ConnectionIn):
    conns = load_connections()
    for i, c in enumerate(conns):
        if c["id"] == conn_id:
            updated = body.model_dump()
            updated["id"] = conn_id
            updated["schema"] = updated.pop("schema_name")
            conns[i] = updated
            save_connections(conns)
            return _safe(updated)
    raise HTTPException(404, "Connection not found")


@router.delete("/{conn_id}")
def delete_connection(conn_id: str):
    conns = [c for c in load_connections() if c["id"] != conn_id]
    save_connections(conns)
    return {"ok": True}


@router.post("/test")
def test_connection_direct(body: ConnectionIn):
    conn = body.model_dump()
    conn["schema"] = conn.pop("schema_name")
    connector = get_connector(conn)
    try:
        ok = connector.test_connection()
        return {"success": ok}
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        connector.close()


@router.post("/{conn_id}/test")
def test_connection(conn_id: str):
    conn = _get_by_id(conn_id)
    connector = get_connector(conn)
    try:
        ok = connector.test_connection()
        return {"success": ok}
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        connector.close()


def _get_by_id(conn_id: str) -> dict:
    for c in load_connections():
        if c["id"] == conn_id:
            return c
    raise HTTPException(404, "Connection not found")


def _safe(c: dict) -> dict:
    return {k: v for k, v in c.items() if k != "password"}
