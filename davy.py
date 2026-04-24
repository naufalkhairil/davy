#!/usr/bin/env python3
"""
python davy.py validate \
  --source '{"connection":"pg_source","tables":[
      {"name":"transactions","partition_col":"txn_date","pk_col":"txn_id","amount_col":"amount"},
      {"name":"orders","partition_col":"order_date","pk_col":"order_id","amount_col":"amount"}
  ]}' \
  --target '{"connection":"mysql_target","tables":[
      {"name":"transactions","partition_col":"txn_date","pk_col":"txn_id","amount_col":"amount"},
      {"name":"orders","partition_col":"order_date","pk_col":"order_id","amount_col":"amount",
       "metrics":{"row_count":{"warn":0.01,"fail":0.05}}}
  ]}'

python davy.py connection add --name pg_source --type postgresql --config '{"dsn":"..."}'
python davy.py connection list
python davy.py connection delete --name pg_source
"""
import argparse
import json
import os
import sys

from internal.repository.connection_repo import ConnectionRepository
from internal.repository.result_repo import ResultRepository
from internal.usecase.validate import ValidateUseCase, DEFAULT_METRICS
from internal.usecase.connection import ConnectionUseCase


def _dsn():
    dsn = os.environ.get("REGISTRY_DSN")
    if not dsn:
        print("Error: REGISTRY_DSN environment variable not set", file=sys.stderr)
        raise SystemExit(1)
    return dsn


def _parse_side(raw: str, side: str) -> tuple[str, list[dict]]:
    try:
        obj = json.loads(raw)
    except json.JSONDecodeError as e:
        print(f"Error: --{side} is not valid JSON: {e}", file=sys.stderr)
        raise SystemExit(1)
    if "connection" not in obj or "tables" not in obj:
        print(f"Error: --{side} must have 'connection' and 'tables' keys", file=sys.stderr)
        raise SystemExit(1)
    for t in obj["tables"]:
        t.setdefault("pk_col", "id")
        t.setdefault("amount_col", "amount")
        # do NOT default metrics here — resolved during merge in cmd_validate
    return obj["connection"], obj["tables"]


def cmd_validate(args):
    from datetime import date as _date
    run_date = args.date or _date.today().isoformat()

    source_conn, source_tables = _parse_side(args.source, "source")
    target_conn, target_tables = _parse_side(args.target, "target")

    # Metrics resolution: target > source > DEFAULT_METRICS
    table_cfgs = []
    for i, src_t in enumerate(source_tables):
        tgt_t = target_tables[i] if i < len(target_tables) else {}
        metrics = tgt_t.get("metrics") or src_t.get("metrics") or DEFAULT_METRICS
        table_cfgs.append({
            "source_table": src_t["name"],
            "target_table": tgt_t.get("name", src_t["name"]),
            "label": src_t["name"],
            "partition_col": src_t["partition_col"],
            "pk_col": src_t.get("pk_col", "id"),
            "amount_col": src_t.get("amount_col", "amount"),
            "metrics": metrics,
        })

    dsn = _dsn()
    uc = ValidateUseCase(ConnectionRepository(dsn), ResultRepository(dsn))
    run_id, all_results, errors = uc.run(run_date, source_conn, target_conn, table_cfgs)
    print(f"Run ID: {run_id}")

    for table_name, results in all_results:
        for r in results:
            rel = f"{r['rel_diff']:.4f}%" if r["rel_diff"] is not None else "n/a"
            print(f"[{table_name}] {r['metric']:15s}  source={r['source_val']}  "
                  f"target={r['target_val']}  rel_diff={rel}  → {r['status']}")

    for table_name, err in errors:
        print(f"[{table_name}] ERROR: {err}", file=sys.stderr)

    if errors:
        raise SystemExit(1)


def cmd_connection(args):
    uc = ConnectionUseCase(ConnectionRepository(_dsn()))

    if args.conn_command == "add":
        uc.add(args.name, args.type, json.loads(args.config))
        print(f"Added connection '{args.name}' (type={args.type})")
    elif args.conn_command == "list":
        rows = uc.list()
        if not rows:
            print("No connections registered.")
        for r in rows:
            print(f"{r['name']:30s}  type={r['type']:12s}  created={r['created_at']}")
    elif args.conn_command == "delete":
        uc.delete(args.name)
        print(f"Deleted connection '{args.name}'")


def main():
    parser = argparse.ArgumentParser(prog="davy")
    sub = parser.add_subparsers(dest="command", required=True)

    # validate
    v = sub.add_parser("validate", help="Run data validation")
    v.add_argument("--date",   default=None, help="Partition date (YYYY-MM-DD), defaults to today")
    v.add_argument("--source", required=True,
                   help='JSON: {"connection":"<name>","tables":[{"name":"...","partition_col":"...",'
                        '"pk_col":"...","amount_col":"...","metrics":{...}}]}')
    v.add_argument("--target", required=True,
                   help='JSON: {"connection":"<name>","tables":[...]} — same shape as --source')

    # connection
    c = sub.add_parser("connection", help="Manage connections")
    csub = c.add_subparsers(dest="conn_command", required=True)

    add_c = csub.add_parser("add")
    add_c.add_argument("--name",   required=True)
    add_c.add_argument("--type",   required=True,
                       choices=["postgresql", "mysql", "databricks", "bigquery"])
    add_c.add_argument("--config", required=True, help="JSON string of connection config")

    csub.add_parser("list")

    del_c = csub.add_parser("delete")
    del_c.add_argument("--name", required=True)

    args = parser.parse_args()

    if args.command == "validate":
        cmd_validate(args)
    elif args.command == "connection":
        cmd_connection(args)


if __name__ == "__main__":
    main()
