from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import database

router = APIRouter(prefix="/setup", tags=["setup"])


class SetupRequest(BaseModel):
    dsn: str  # e.g. "postgresql://user:pass@host:5432/dbname"


@router.get("/status")
def setup_status():
    return {"configured": database.is_configured()}


@router.post("/test")
def test_setup(body: SetupRequest):
    ok, err = database.test_dsn(body.dsn)
    return {"success": ok, "error": err}


@router.post("")
def do_setup(body: SetupRequest):
    try:
        database.setup(body.dsn)
        return {"success": True}
    except Exception as e:
        raise HTTPException(400, detail=str(e))
