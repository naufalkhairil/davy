from connectors.base import BaseConnector


def _q(name: str) -> str:
    return f"`{name}`"


def _date_where(col, start, end) -> str:
    if not col or not start or not end:
        return ""
    return f" WHERE {_q(col)} BETWEEN '{start}' AND '{end}'"


def _run_one_side(connector: BaseConnector, table: str, numeric_col: str,
                  date_col=None, date_start=None, date_end=None) -> dict:
    where = _date_where(date_col, date_start, date_end)
    sql = (
        f"SELECT SUM({_q(numeric_col)}) as sum_val, MIN({_q(numeric_col)}) as min_val, "
        f"MAX({_q(numeric_col)}) as max_val, AVG({_q(numeric_col)}) as avg_val, "
        f"COUNT(DISTINCT {_q(numeric_col)}) as distinct_count FROM {table}{where}"
    )
    return connector.execute_query(sql)[0]


def merge(src_row: dict, tgt_row: dict, numeric_col: str) -> dict:
    results = {}
    all_passed = True
    for key in ["sum_val", "min_val", "max_val", "avg_val", "distinct_count"]:
        sv = float(src_row[key] or 0)
        tv = float(tgt_row[key] or 0)
        passed = abs(sv - tv) <= max(abs(sv), abs(tv), 1) * 1e-9
        if not passed:
            all_passed = False
        results[key] = {"source": sv, "target": tv, "delta": abs(sv - tv), "passed": passed}
    return {"column": numeric_col, "checks": results, "passed": all_passed}


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str,
        numeric_col: str, tgt_numeric_col: str = "", date_col=None, date_start=None, date_end=None) -> dict:
    tgt_col = tgt_numeric_col or numeric_col
    return merge(
        _run_one_side(src, src_table, numeric_col, date_col, date_start, date_end),
        _run_one_side(tgt, tgt_table, tgt_col, date_col, date_start, date_end),
        numeric_col,
    )
