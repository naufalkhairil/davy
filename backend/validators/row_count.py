from connectors.base import BaseConnector


def _q(name: str) -> str:
    return f"`{name}`"


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str,
        date_col: str = None, date_start: str = None, date_end: str = None) -> dict:
    where = _date_where(date_col, date_start, date_end)
    src_count = src.execute_query(f"SELECT COUNT(*) as cnt FROM {src_table}{where}")[0]["cnt"]
    tgt_count = tgt.execute_query(f"SELECT COUNT(*) as cnt FROM {tgt_table}{where}")[0]["cnt"]
    return {
        "source": src_count,
        "target": tgt_count,
        "delta": abs(src_count - tgt_count),
        "passed": src_count == tgt_count,
    }


def _date_where(col, start, end) -> str:
    if not col or not start or not end:
        return ""
    return f" WHERE {_q(col)} BETWEEN '{start}' AND '{end}'"
