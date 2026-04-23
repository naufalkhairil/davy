from datetime import date as Date
from typing import Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from api.deps import get_validate_uc
from internal.usecase.validate import ValidateUseCase, DEFAULT_METRICS

router = APIRouter(prefix="/validate", tags=["validate"])


class TableConfig(BaseModel):
    name: str
    partition_col: str
    pk_col: str = "id"
    amount_col: str = "amount"
    metrics: dict[str, Any] | None = None


class SideConfig(BaseModel):
    connection: str
    tables: list[TableConfig]


class ValidateRequest(BaseModel):
    date: Date | None = None
    source: SideConfig
    target: SideConfig


@router.post("")
def run_validate(req: ValidateRequest, uc: ValidateUseCase = Depends(get_validate_uc)):
    run_date = req.date.isoformat() if req.date else Date.today().isoformat()

    target_by_name = {t.name: t for t in req.target.tables}
    table_cfgs = []
    for src_t in req.source.tables:
        tgt_t = target_by_name.get(src_t.name)
        metrics = (
            (tgt_t.metrics if tgt_t else None)
            or src_t.metrics
            or DEFAULT_METRICS
        )
        table_cfgs.append({
            "name": src_t.name,
            "partition_col": src_t.partition_col,
            "pk_col": src_t.pk_col,
            "amount_col": src_t.amount_col,
            "metrics": metrics,
        })

    try:
        run_id, all_results, errors = uc.run(
            run_date, req.source.connection, req.target.connection, table_cfgs
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    return {
        "run_id": run_id,
        "date": run_date,
        "results": [
            {"table": name, "metrics": results}
            for name, results in all_results
        ],
        "errors": [
            {"table": name, "error": str(err)}
            for name, err in errors
        ],
    }
