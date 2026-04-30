from connectors.base import BaseConnector


def _q(name: str) -> str:
    return f"`{name}`"


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str,
        pk_col: str, tgt_pk_col: str = "", date_col: str = None, date_start: str = None, date_end: str = None) -> dict:
    tgt_pk = tgt_pk_col or pk_col
    where = _date_where(date_col, date_start, date_end)
    src_keys = {r[pk_col] for r in src.execute_query(f"SELECT {_q(pk_col)} FROM {src_table}{where}")}
    tgt_keys = {r[tgt_pk] for r in tgt.execute_query(f"SELECT {_q(tgt_pk)} FROM {tgt_table}{where}")}
    missing_in_target = src_keys - tgt_keys
    missing_in_source = tgt_keys - src_keys
    return {
        "missing_in_target": len(missing_in_target),
        "missing_in_source": len(missing_in_source),
        "missing_in_target_sample": list(missing_in_target)[:10],
        "missing_in_source_sample": list(missing_in_source)[:10],
        "passed": len(missing_in_target) == 0 and len(missing_in_source) == 0,
    }


def _date_where(col, start, end) -> str:
    if not col or not start or not end:
        return ""
    return f" WHERE {_q(col)} BETWEEN '{start}' AND '{end}'"
