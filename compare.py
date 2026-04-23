from connectors.databricks import DatabricksConnector
from connectors.bigquery import BigQueryConnector


def build_connector(conn_info: dict):
    t = conn_info["type"]
    cfg = conn_info["config"]
    if t == "databricks":
        return DatabricksConnector(cfg)
    if t == "bigquery":
        return BigQueryConnector(cfg)
    raise ValueError(f"Unsupported connector type: {t}")


def evaluate(metric: str, source_val, target_val, thresholds: dict) -> str:
    if source_val is None or source_val == 0:
        return "PASS"
    rel = abs((source_val - target_val) / source_val)
    cfg = thresholds.get(metric, {})
    if cfg.get("fail") is not None and rel > cfg["fail"]:
        return "FAIL"
    if cfg.get("warn") is not None and rel > cfg["warn"]:
        return "WARN"
    return "PASS"


def compare(table_cfg: dict, snapshot_a: dict, snapshot_b: dict) -> list[dict]:
    results = []
    thresholds = table_cfg.get("metrics", {})
    metrics = ["row_count", "distinct_keys", "total_amount", "null_count"]
    for metric in metrics:
        a = snapshot_a.get(metric)
        b = snapshot_b.get(metric)
        if a is None and b is None:
            continue
        a_num = float(a) if a is not None else None
        b_num = float(b) if b is not None else None
        abs_diff = (a_num - b_num) if (a_num is not None and b_num is not None) else None
        rel_diff = (abs_diff / a_num * 100) if (abs_diff is not None and a_num and a_num != 0) else None
        status = evaluate(metric, a_num, b_num, thresholds)
        results.append({
            "metric": metric,
            "source_val": a_num,
            "target_val": b_num,
            "abs_diff": abs_diff,
            "rel_diff": rel_diff,
            "status": status,
        })
    return results
