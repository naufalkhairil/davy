from connectors.base import BaseConnector


def _q(name: str) -> str:
    return f"`{name}`"


def _date_where(col, start, end) -> str:
    if not col or not start or not end:
        return ""
    return f" WHERE {_q(col)} BETWEEN '{start}' AND '{end}'"


def _fetch_keys(connector: BaseConnector, table: str, pk_col: str,
                date_col=None, date_start=None, date_end=None) -> set:
    where = _date_where(date_col, date_start, date_end)
    return {r[pk_col] for r in connector.execute_query(f"SELECT {_q(pk_col)} FROM {table}{where}")}


def merge(src_keys: set, tgt_keys: set) -> dict:
    missing_in_target = src_keys - tgt_keys
    missing_in_source = tgt_keys - src_keys
    return {
        "missing_in_target": len(missing_in_target),
        "missing_in_source": len(missing_in_source),
        "missing_in_target_sample": list(missing_in_target)[:10],
        "missing_in_source_sample": list(missing_in_source)[:10],
        "passed": not missing_in_target and not missing_in_source,
    }


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str,
        pk_col: str, tgt_pk_col: str = "", date_col=None, date_start=None, date_end=None) -> dict:
    tgt_pk = tgt_pk_col or pk_col
    return merge(
        _fetch_keys(src, src_table, pk_col, date_col, date_start, date_end),
        _fetch_keys(tgt, tgt_table, tgt_pk, date_col, date_start, date_end),
    )
