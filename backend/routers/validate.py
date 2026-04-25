from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from storage import load_connections
from connectors import get_connector
import validators.row_count as vc_row
import validators.pk_integrity as vc_pk
import validators.aggregates as vc_agg
import validators.null_rate as vc_null
import validators.schema_compare as vc_schema

router = APIRouter(prefix="/validate", tags=["validate"])


class TablePair(BaseModel):
    src_conn_id: str
    tgt_conn_id: str
    src_table: str
    tgt_table: str
    pk_col: str
    tgt_pk_col: str = ""
    numeric_col: str
    tgt_numeric_col: str = ""
    date_col: str = None
    tgt_date_col: str = None
    date_start: str = None
    date_end: str = None


class ValidateRequest(BaseModel):
    pairs: list[TablePair]


@router.post("")
def run_validation(body: ValidateRequest):
    conns = {c["id"]: c for c in load_connections()}
    results = []
    for pair in body.pairs:
        src_cfg = conns.get(pair.src_conn_id)
        tgt_cfg = conns.get(pair.tgt_conn_id)
        if not src_cfg or not tgt_cfg:
            raise HTTPException(404, "Connection not found")

        src = get_connector(src_cfg)
        tgt = get_connector(tgt_cfg)
        try:
            tgt_pk = pair.tgt_pk_col or pair.pk_col
            tgt_num = pair.tgt_numeric_col or pair.numeric_col
            tgt_date = pair.tgt_date_col or pair.date_col
            src_kw = dict(date_col=pair.date_col, date_start=pair.date_start, date_end=pair.date_end)
            where = f" WHERE {pair.date_col} BETWEEN '{pair.date_start}' AND '{pair.date_end}'" if pair.date_col and pair.date_start and pair.date_end else ""
            tgt_where = f" WHERE {tgt_date} BETWEEN '{pair.date_start}' AND '{pair.date_end}'" if tgt_date and pair.date_start and pair.date_end else ""
            result = {
                "src_table": pair.src_table,
                "tgt_table": pair.tgt_table,
                "schema": vc_schema.run(src, tgt, pair.src_table, pair.tgt_table),
                "row_count": vc_row.run(src, tgt, pair.src_table, pair.tgt_table, **src_kw),
                "pk_integrity": vc_pk.run(src, tgt, pair.src_table, pair.tgt_table, pair.pk_col, tgt_pk, **src_kw),
                "aggregates": vc_agg.run(src, tgt, pair.src_table, pair.tgt_table, pair.numeric_col, tgt_num, **src_kw),
                "null_rate": vc_null.run(src, tgt, pair.src_table, pair.tgt_table, **src_kw),
                "src_sample": src.execute_query(f"SELECT * FROM {pair.src_table}{where} ORDER BY {pair.pk_col} LIMIT 10"),
                "tgt_sample": tgt.execute_query(f"SELECT * FROM {pair.tgt_table}{tgt_where} ORDER BY {tgt_pk} LIMIT 10"),
            }
            result["passed"] = all(result[k]["passed"] for k in ["schema", "row_count", "pk_integrity", "aggregates", "null_rate"])
            if result["row_count"]["source"] == 0 and result["row_count"]["target"] == 0:
                result["status"] = "no_data"
            else:
                result["status"] = "passed" if result["passed"] else "failed"
            results.append(result)
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))
        finally:
            src.close()
            tgt.close()

    return {"results": results}
