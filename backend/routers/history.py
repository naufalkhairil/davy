from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
import storage

router = APIRouter(prefix="/history", tags=["history"])


class ValidationRunIn(BaseModel):
    id: str
    run_at: str
    pairs: list = []
    results: list = []
    passed: bool = False
    pass_rate: int = 0


class ChatRunIn(BaseModel):
    id: str
    run_at: str
    question: str = ""
    src_conn: str = ""
    tgt_conn: str = ""
    src_table: str = ""
    tgt_table: str = ""
    src_sql: str = ""
    tgt_sql: str = ""
    src_results: list = []
    tgt_results: list = []
    src_error: str = ""
    tgt_error: str = ""
    success: bool = False
    fixes: int = 0


@router.get("/validations")
def list_validation_runs():
    return storage.load_validation_runs()


@router.post("/validations")
def save_validation_run(body: ValidationRunIn):
    storage.save_validation_run(body.model_dump())
    return {"ok": True}


@router.delete("/validations/{run_id}")
def delete_validation_run(run_id: str):
    storage.delete_validation_run(run_id)
    return {"ok": True}


@router.get("/chats")
def list_chat_runs():
    return storage.load_chat_runs()


@router.post("/chats")
def save_chat_run(body: ChatRunIn):
    storage.save_chat_run(body.model_dump())
    return {"ok": True}
