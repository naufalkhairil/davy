#!/usr/bin/env python3
"""
Usage:
  python validate.py --date 2026-04-23 \
                     --source databricks_prod \
                     --target bigquery_prod \
                     --tables transactions,orders \
                     --config thresholds.yaml
"""
import argparse
import uuid
import yaml
from concurrent.futures import ThreadPoolExecutor, as_completed

import registry
from compare import build_connector, compare
from store import save_results


def validate_table(table_cfg, source_conn, target_conn, date, run_id):
    name = table_cfg["name"]
    pk = table_cfg.get("pk_col", "id")
    amount = table_cfg.get("amount_col", "amount")
    partition = table_cfg["partition_col"]

    print(f"[{name}] fetching snapshots...")
    snap_a = source_conn.fetch_snapshot(name, partition, pk, amount, date)
    snap_b = target_conn.fetch_snapshot(name, partition, pk, amount, date)

    results = compare(table_cfg, snap_a, snap_b)
    save_results(run_id, date, name, results)

    for r in results:
        print(f"[{name}] {r['metric']:15s}  source={r['source_val']}  target={r['target_val']}"
              f"  rel_diff={r['rel_diff']:.4f}%  → {r['status']}" if r['rel_diff'] is not None
              else f"[{name}] {r['metric']:15s}  source={r['source_val']}  target={r['target_val']}  → {r['status']}")
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--date",    required=True, help="Partition date (YYYY-MM-DD)")
    parser.add_argument("--source",  required=True, help="Source connection name")
    parser.add_argument("--target",  required=True, help="Target connection name")
    parser.add_argument("--tables",  default=None,  help="Comma-separated table names (default: all in config)")
    parser.add_argument("--config",  default="thresholds.yaml")
    args = parser.parse_args()

    with open(args.config) as f:
        cfg = yaml.safe_load(f)

    table_cfgs = cfg["tables"]
    if args.tables:
        names = set(args.tables.split(","))
        table_cfgs = [t for t in table_cfgs if t["name"] in names]

    source_info = registry.lookup(args.source)
    target_info = registry.lookup(args.target)
    source_conn = build_connector(source_info)
    target_conn = build_connector(target_info)

    run_id = str(uuid.uuid4())
    print(f"Run ID: {run_id}  date={args.date}  tables={[t['name'] for t in table_cfgs]}")

    with ThreadPoolExecutor(max_workers=10) as executor:
        futures = {
            executor.submit(validate_table, t, source_conn, target_conn, args.date, run_id): t["name"]
            for t in table_cfgs
        }
        failed = []
        for future in as_completed(futures):
            table_name = futures[future]
            try:
                future.result()
            except Exception as e:
                print(f"[{table_name}] ERROR: {e}")
                failed.append(table_name)

    if failed:
        print(f"\nFailed tables: {failed}")
        raise SystemExit(1)
    print("\nDone.")


if __name__ == "__main__":
    main()
