from connectors.base import BaseConnector


def _q(name: str) -> str:
    return f"`{name}`"


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str,
        numeric_col: str, tgt_numeric_col: str = "", date_col: str = None, date_start: str = None, date_end: str = None) -> dict:
    tgt_col = tgt_numeric_col or numeric_col
    where = _date_where(date_col, date_start, date_end)
    src_sql = (
        f"SELECT SUM({_q(numeric_col)}) as sum_val, MIN({_q(numeric_col)}) as min_val, "
        f"MAX({_q(numeric_col)}) as max_val, AVG({_q(numeric_col)}) as avg_val, "
        f"COUNT(DISTINCT {_q(numeric_col)}) as distinct_count FROM {src_table}{where}"
    )
    tgt_sql = (
        f"SELECT SUM({_q(tgt_col)}) as sum_val, MIN({_q(tgt_col)}) as min_val, "
        f"MAX({_q(tgt_col)}) as max_val, AVG({_q(tgt_col)}) as avg_val, "
        f"COUNT(DISTINCT {_q(tgt_col)}) as distinct_count FROM {tgt_table}{where}"
    )
    src_row = src.execute_query(src_sql)[0]
    tgt_row = tgt.execute_query(tgt_sql)[0]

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


def _date_where(col, start, end) -> str:
    if not col or not start or not end:
        return ""
    return f" WHERE {_q(col)} BETWEEN '{start}' AND '{end}'"
