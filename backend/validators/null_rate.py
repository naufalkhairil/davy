from connectors.base import BaseConnector

TOLERANCE = 0.001  # 0.1%


def _q(name: str) -> str:
    return f"`{name}`"


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str,
        date_col: str = None, date_start: str = None, date_end: str = None) -> dict:
    where = _date_where(date_col, date_start, date_end)
    src_schema = src.fetch_schema(src_table)
    columns = [c["column_name"] for c in src_schema]

    results = {}
    all_passed = True
    for col in columns:
        sql = (
            f"SELECT COUNT(*) as total, "
            f"SUM(CASE WHEN {_q(col)} IS NULL THEN 1 ELSE 0 END) as null_count "
            f"FROM {{table}}{where}"
        )
        sr = src.execute_query(sql.format(table=src_table))[0]
        tr = tgt.execute_query(sql.format(table=tgt_table))[0]
        src_rate = float(sr["null_count"]) / float(sr["total"]) if sr["total"] else 0
        tgt_rate = float(tr["null_count"]) / float(tr["total"]) if tr["total"] else 0
        passed = abs(src_rate - tgt_rate) <= TOLERANCE
        if not passed:
            all_passed = False
        results[col] = {"source_null_rate": src_rate, "target_null_rate": tgt_rate, "passed": passed}

    return {"columns": results, "passed": all_passed}


def _date_where(col, start, end) -> str:
    if not col or not start or not end:
        return ""
    return f" WHERE {_q(col)} BETWEEN '{start}' AND '{end}'"
