import json as json_mod
import datetime
from decimal import Decimal
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from storage import load_connections


def _default(o):
    if isinstance(o, (datetime.date, datetime.datetime)):
        return o.isoformat()
    if isinstance(o, Decimal):
        return float(o)
    raise TypeError(f"Object of type {type(o).__name__} is not JSON serializable")


def _dumps(obj):
    return json_mod.dumps(obj, default=_default)
from connectors import get_connector
import validators.row_count as vc_row
import validators.pk_integrity as vc_pk
import validators.aggregates as vc_agg
import validators.null_rate as vc_null
import validators.schema_compare as vc_schema

router = APIRouter(prefix="/validate", tags=["validate"])

STEPS = [
    ("schema", "Schema Comparison"),
    ("row_count", "Row Count"),
    ("pk_integrity", "PK Integrity"),
    ("aggregates", "Aggregates"),
    ("null_rate", "Null Rate"),
    ("samples", "Fetching Samples"),
]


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
    def generate():
        conns = {c["id"]: c for c in load_connections()}
        results = []
        total_steps = len(body.pairs) * len(STEPS)
        done = 0

        for pair_idx, pair in enumerate(body.pairs):
            src_cfg = conns.get(pair.src_conn_id)
            tgt_cfg = conns.get(pair.tgt_conn_id)
            if not src_cfg or not tgt_cfg:
                yield f"data: {_dumps({'error': 'Connection not found'})}\n\n"
                return

            src = get_connector(src_cfg)
            tgt = get_connector(tgt_cfg)
            try:
                tgt_pk = pair.tgt_pk_col or pair.pk_col
                tgt_num = pair.tgt_numeric_col or pair.numeric_col
                tgt_date = pair.tgt_date_col or pair.date_col
                src_kw = dict(date_col=pair.date_col, date_start=pair.date_start, date_end=pair.date_end)
                where = f" WHERE `{pair.date_col}` BETWEEN '{pair.date_start}' AND '{pair.date_end}'" if pair.date_col and pair.date_start and pair.date_end else ""
                tgt_where = f" WHERE `{tgt_date}` BETWEEN '{pair.date_start}' AND '{pair.date_end}'" if tgt_date and pair.date_start and pair.date_end else ""

                pair_label = f"{pair.src_table} → {pair.tgt_table}"
                result = {"src_table": pair.src_table, "tgt_table": pair.tgt_table}

                def emit(step_name):
                    nonlocal done
                    done += 1
                    pct = round(done / total_steps * 100)
                    yield f"data: {_dumps({'progress': pct, 'pair': pair_label, 'step': step_name})}\n\n"

                yield from emit("Schema Comparison")
                result["schema"] = vc_schema.run(src, tgt, pair.src_table, pair.tgt_table)

                yield from emit("Row Count")
                result["row_count"] = vc_row.run(src, tgt, pair.src_table, pair.tgt_table, **src_kw)

                yield from emit("PK Integrity")
                result["pk_integrity"] = vc_pk.run(src, tgt, pair.src_table, pair.tgt_table, pair.pk_col, tgt_pk, **src_kw)

                yield from emit("Aggregates")
                result["aggregates"] = vc_agg.run(src, tgt, pair.src_table, pair.tgt_table, pair.numeric_col, tgt_num, **src_kw)

                yield from emit("Null Rate")
                result["null_rate"] = vc_null.run(src, tgt, pair.src_table, pair.tgt_table, **src_kw)

                yield from emit("Fetching Samples")
                result["src_sample"] = src.execute_query(f"SELECT * FROM {pair.src_table}{where} ORDER BY `{pair.pk_col}` LIMIT 10")
                result["tgt_sample"] = tgt.execute_query(f"SELECT * FROM {pair.tgt_table}{tgt_where} ORDER BY `{tgt_pk}` LIMIT 10")

                result["passed"] = all(result[k]["passed"] for k in ["schema", "row_count", "pk_integrity", "aggregates", "null_rate"])
                if result["row_count"]["source"] == 0 and result["row_count"]["target"] == 0:
                    result["status"] = "no_data"
                else:
                    result["status"] = "passed" if result["passed"] else "failed"
                results.append(result)
            except Exception as e:
                yield f"data: {_dumps({'error': str(e)})}\n\n"
                return
            finally:
                src.close()
                tgt.close()

        yield f"data: {_dumps({'results': results})}\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")
