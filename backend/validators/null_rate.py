from connectors.base import BaseConnector

TOLERANCE = 0.001


def _q(name: str) -> str:
    return f"`{name}`"


def _date_where(col, start, end) -> str:
    if not col or not start or not end:
        return ""
    return f" WHERE {_q(col)} BETWEEN '{start}' AND '{end}'"


def _run_one_side(connector: BaseConnector, table: str, schema: dict,
                  date_col=None, date_start=None, date_end=None) -> dict:
    where = _date_where(date_col, date_start, date_end)
    columns = list(schema.keys()) if isinstance(schema, dict) else [c["column_name"] for c in schema]
    result = {}
    for col in columns:
        sql = (
            f"SELECT COUNT(*) as total, "
            f"SUM(CASE WHEN {_q(col)} IS NULL THEN 1 ELSE 0 END) as null_count "
            f"FROM {table}{where}"
        )
        row = connector.execute_query(sql)[0]
        result[col] = float(row["null_count"]) / float(row["total"]) if row["total"] else 0.0
    return result


def merge(src_rates: dict, tgt_rates: dict) -> dict:
    results = {}
    all_passed = True
    for col in src_rates:
        sr = src_rates[col]
        tr = tgt_rates.get(col, 0.0)
        passed = abs(sr - tr) <= TOLERANCE
        if not passed:
            all_passed = False
        results[col] = {"source_null_rate": sr, "target_null_rate": tr, "passed": passed}
    return {"columns": results, "passed": all_passed}


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str,
        date_col=None, date_start=None, date_end=None) -> dict:
    src_schema = src.fetch_schema(src_table)
    return merge(
        _run_one_side(src, src_table, src_schema, date_col, date_start, date_end),
        _run_one_side(tgt, tgt_table, src_schema, date_col, date_start, date_end),
    )
