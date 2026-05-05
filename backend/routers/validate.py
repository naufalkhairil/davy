import json as json_mod
import datetime
import queue
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from decimal import Decimal
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from storage import get_connection_by_id
from connectors import get_connector
import validators.row_count as vc_row
import validators.pk_integrity as vc_pk
import validators.aggregates as vc_agg
import validators.null_rate as vc_null
import validators.schema_compare as vc_schema

router = APIRouter(prefix="/validate", tags=["validate"])


def _default(o):
    if isinstance(o, (datetime.date, datetime.datetime)):
        return o.isoformat()
    if isinstance(o, Decimal):
        return float(o)
    raise TypeError(f"Object of type {type(o).__name__} is not JSON serializable")


def _dumps(obj):
    return json_mod.dumps(obj, default=_default)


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


def _run_side(cfg: dict, pair: TablePair, side: str, emit) -> dict:
    """Run all validation steps for one side (src or tgt). Calls emit(step_name) after each step."""
    is_src = side == "src"
    table = pair.src_table if is_src else pair.tgt_table
    pk = pair.pk_col if is_src else (pair.tgt_pk_col or pair.pk_col)
    num_col = pair.numeric_col if is_src else (pair.tgt_numeric_col or pair.numeric_col)
    date_col = pair.date_col if is_src else (pair.tgt_date_col or pair.date_col)
    kw = dict(date_col=pair.date_col, date_start=pair.date_start, date_end=pair.date_end)

    connector = get_connector(cfg)
    try:
        schema = vc_schema._fetch_one_side(connector, table)
        emit("Schema")
        row_count = vc_row._run_one_side(connector, table, **kw)
        emit("Row Count")
        pk_keys = vc_pk._fetch_keys(connector, table, pk, **kw)
        emit("PK Integrity")
        agg = vc_agg._run_one_side(connector, table, num_col, **kw)
        emit("Aggregates")
        null = vc_null._run_one_side(connector, table, schema, **kw)
        emit("Null Rate")
        where = f" WHERE `{pair.date_col}` BETWEEN '{pair.date_start}' AND '{pair.date_end}'" if pair.date_col and pair.date_start and pair.date_end else ""
        sample = connector.execute_query(f"SELECT * FROM {table}{where} ORDER BY `{pk}` LIMIT 10")
        emit("Samples")
        return {"schema": schema, "row_count": row_count, "pk_keys": pk_keys, "agg": agg, "null": null, "sample": sample}
    finally:
        connector.close()


@router.post("")
def run_validation(body: ValidateRequest):
    def generate():
        # Pre-load connection configs
        conns = {}
        for pair in body.pairs:
            for cid in (pair.src_conn_id, pair.tgt_conn_id):
                if cid not in conns:
                    c = get_connection_by_id(cid)
                    if c:
                        cfg = dict(c)
                        cfg["schema"] = cfg.pop("schema_name", cfg.get("schema", ""))
                        conns[cid] = cfg

        results = []
        STEPS_PER_SIDE = 6  # schema, row_count, pk, agg, null, samples
        total_events = len(body.pairs) * 2 * STEPS_PER_SIDE
        done_count = [0]
        lock = threading.Lock()

        for pair in body.pairs:
            src_cfg = conns.get(pair.src_conn_id)
            tgt_cfg = conns.get(pair.tgt_conn_id)
            if not src_cfg or not tgt_cfg:
                yield f"data: {_dumps({'error': 'Connection not found'})}\n\n"
                return

            pair_label = f"{pair.src_table} → {pair.tgt_table}"
            q = queue.Queue()
            side_results = {}
            errors = []

            def make_emit(side, step_label):
                def emit(step_name):
                    with lock:
                        done_count[0] += 1
                        pct = round(done_count[0] / total_events * 100)
                    q.put(_dumps({"progress": pct, "pair": pair_label, "step": step_name, "side": side}))
                return emit

            def run_src():
                try:
                    side_results["src"] = _run_side(src_cfg, pair, "src", make_emit("src", ""))
                except Exception as e:
                    errors.append(str(e))
                finally:
                    q.put(None)  # sentinel

            def run_tgt():
                try:
                    side_results["tgt"] = _run_side(tgt_cfg, pair, "tgt", make_emit("tgt", ""))
                except Exception as e:
                    errors.append(str(e))
                finally:
                    q.put(None)  # sentinel

            with ThreadPoolExecutor(max_workers=2) as pool:
                pool.submit(run_src)
                pool.submit(run_tgt)

                # Drain queue until both sentinels received
                sentinels = 0
                while sentinels < 2:
                    msg = q.get()
                    if msg is None:
                        sentinels += 1
                    else:
                        yield f"data: {msg}\n\n"

            if errors:
                yield f"data: {_dumps({'error': errors[0]})}\n\n"
                return

            # Merge src + tgt side results
            src = side_results["src"]
            tgt = side_results["tgt"]

            result = {
                "src_table": pair.src_table,
                "tgt_table": pair.tgt_table,
                "schema": vc_schema.merge(src["schema"], tgt["schema"]),
                "row_count": vc_row.merge(src["row_count"], tgt["row_count"]),
                "pk_integrity": vc_pk.merge(src["pk_keys"], tgt["pk_keys"]),
                "aggregates": vc_agg.merge(src["agg"], tgt["agg"], pair.numeric_col),
                "null_rate": vc_null.merge(src["null"], tgt["null"]),
                "src_sample": src["sample"],
                "tgt_sample": tgt["sample"],
            }
            result["passed"] = all(result[k]["passed"] for k in ["schema", "row_count", "pk_integrity", "aggregates", "null_rate"])
            result["status"] = "no_data" if result["row_count"]["source"] == 0 and result["row_count"]["target"] == 0 else ("passed" if result["passed"] else "failed")
            results.append(result)

        yield f"data: {_dumps({'results': results})}\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")
