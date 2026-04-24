import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed

from internal.connector.factory import build_connector
from internal.repository.connection_repo import ConnectionRepository
from internal.repository.result_repo import ResultRepository

DEFAULT_METRICS = {
    "row_count":        {"warn": 0.01,  "fail": 0},
    "total_amount":     {"warn": 0.01, "fail": 0},
    "null_count":       {"warn": 0,     "fail": 0},
    "distinct_keys":    {"warn": 0,    "fail": 0}
}


def _evaluate(metric: str, source_val, target_val, thresholds: dict) -> str:
    if source_val is None or source_val == 0:
        return "PASS"
    rel = abs((source_val - target_val) / source_val)
    cfg = thresholds.get(metric, {})
    if cfg.get("fail") is not None and rel > cfg["fail"]:
        return "FAIL"
    if cfg.get("warn") is not None and rel > cfg["warn"]:
        return "WARN"
    return "PASS"


def _compare(table_cfg: dict, snap_a: dict, snap_b: dict) -> list[dict]:
    thresholds = table_cfg.get("metrics", {})
    results = []
    numeric_metrics = ["row_count", "distinct_keys", "total_amount", "null_count"]
    for metric in numeric_metrics:
        a, b = snap_a.get(metric), snap_b.get(metric)
        if a is None and b is None:
            continue
        a_num = float(a) if a is not None else None
        b_num = float(b) if b is not None else None
        abs_diff = (a_num - b_num) if (a_num is not None and b_num is not None) else None
        rel_diff = (abs_diff / a_num * 100) if (abs_diff is not None and a_num) else None
        results.append({
            "metric": metric,
            "source_val": a_num,
            "target_val": b_num,
            "abs_diff": abs_diff,
            "rel_diff": rel_diff,
            "status": _evaluate(metric, a_num, b_num, thresholds)
        })
    
    time_metrics = ["min_date", "max_date"]
    for metric in time_metrics:
        source_val = snap_a.get(metric)
        target_val = snap_b.get(metric)
        results.append({
            "metric": metric,
            "source_val": source_val,
            "target_val": target_val,
            "abs_diff": None,
            "rel_diff": None,
            "status": "PASS" if source_val == target_val else "FAIL"
        })
        
    return results


class ValidateUseCase:
    def __init__(self, conn_repo: ConnectionRepository, result_repo: ResultRepository):
        self._conn_repo = conn_repo
        self._result_repo = result_repo

    def run(self, date: str, source_name: str, target_name: str,
            table_cfgs: list[dict]) -> tuple[str, list]:
        src_info = self._conn_repo.get(source_name)
        tgt_info = self._conn_repo.get(target_name)
        source = build_connector(src_info["type"], src_info["config"])
        target = build_connector(tgt_info["type"], tgt_info["config"])

        run_id = str(uuid.uuid4())
        all_results = []
        errors = []

        def _validate_table(table_cfg):
            src_name = table_cfg["source_table"]
            tgt_name = table_cfg["target_table"]
            label    = table_cfg.get("label", src_name)
            pk = table_cfg.get("pk_col", "id")
            amount = table_cfg.get("amount_col", "amount")
            partition = table_cfg["partition_col"]
            snap_a = source.fetch_snapshot(src_name, partition, pk, amount, date)
            snap_b = target.fetch_snapshot(tgt_name, partition, pk, amount, date)
            results = _compare(table_cfg, snap_a, snap_b)
            self._result_repo.save(run_id, date, label, results)
            return label, results

        with ThreadPoolExecutor(max_workers=10) as executor:
            futures = {executor.submit(_validate_table, t): t.get("label", t["source_table"]) for t in table_cfgs}
            for future in as_completed(futures):
                table_name = futures[future]
                try:
                    name, results = future.result()
                    all_results.append((name, results))
                except Exception as e:
                    errors.append((table_name, e))

        return run_id, all_results, errors
