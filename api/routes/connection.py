from typing import Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from api.deps import get_connection_uc
from internal.usecase.connection import ConnectionUseCase

router = APIRouter(prefix="/connections", tags=["connections"])


class ConnectionIn(BaseModel):
    name: str
    type: str
    config: dict[str, Any]


@router.get("")
def list_connections(uc: ConnectionUseCase = Depends(get_connection_uc)):
    return uc.list()


@router.post("", status_code=201)
def add_connection(body: ConnectionIn, uc: ConnectionUseCase = Depends(get_connection_uc)):
    try:
        uc.add(body.name, body.type, body.config)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"name": body.name, "type": body.type}


@router.delete("/{name}", status_code=204)
def delete_connection(name: str, uc: ConnectionUseCase = Depends(get_connection_uc)):
    try:
        uc.delete(name)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
