from connectors.base import BaseConnector


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str,
        numeric_col: str, tgt_numeric_col: str = "", date_col: str = None, date_start: str = None, date_end: str = None) -> dict:
    tgt_col = tgt_numeric_col or numeric_col
    where = _date_where(date_col, date_start, date_end)
    src_sql = (
        f"SELECT SUM({numeric_col}) as sum_val, MIN({numeric_col}) as min_val, "
        f"MAX({numeric_col}) as max_val, AVG({numeric_col}) as avg_val, "
        f"COUNT(DISTINCT {numeric_col}) as distinct_count FROM {src_table}{where}"
    )
    tgt_sql = (
        f"SELECT SUM({tgt_col}) as sum_val, MIN({tgt_col}) as min_val, "
        f"MAX({tgt_col}) as max_val, AVG({tgt_col}) as avg_val, "
        f"COUNT(DISTINCT {tgt_col}) as distinct_count FROM {tgt_table}{where}"
    )
    src_row = src.execute_query(src_sql)[0]
    tgt_row = tgt.execute_query(tgt_sql)[0]

    results = {}
    all_passed = True
    for key in ["sum_val", "min_val", "max_val", "avg_val", "distinct_count"]:
        sv = float(src_row[key] or 0)
        tv = float(tgt_row[key] or 0)
        passed = sv == tv
        if not passed:
            all_passed = False
        results[key] = {"source": sv, "target": tv, "delta": abs(sv - tv), "passed": passed}

    return {"column": numeric_col, "checks": results, "passed": all_passed}


def _date_where(col, start, end) -> str:
    if not col or not start or not end:
        return ""
    return f" WHERE {col} BETWEEN '{start}' AND '{end}'"
