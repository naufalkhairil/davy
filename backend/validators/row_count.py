from connectors.base import BaseConnector


def _q(name: str) -> str:
    return f"`{name}`"


def _date_where(col, start, end) -> str:
    if not col or not start or not end:
        return ""
    return f" WHERE {_q(col)} BETWEEN '{start}' AND '{end}'"


def _run_one_side(connector: BaseConnector, table: str, date_col=None, date_start=None, date_end=None) -> int:
    where = _date_where(date_col, date_start, date_end)
    return connector.execute_query(f"SELECT COUNT(*) as cnt FROM {table}{where}")[0]["cnt"]


def merge(src_count: int, tgt_count: int) -> dict:
    return {
        "source": src_count,
        "target": tgt_count,
        "delta": abs(src_count - tgt_count),
        "passed": src_count == tgt_count,
    }


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str,
        date_col=None, date_start=None, date_end=None) -> dict:
    return merge(
        _run_one_side(src, src_table, date_col, date_start, date_end),
        _run_one_side(tgt, tgt_table, date_col, date_start, date_end),
    )
