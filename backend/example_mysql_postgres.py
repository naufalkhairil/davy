"""
Example: Validate orders table between MySQL (source) and PostgreSQL (target).

Prerequisites:
  - MySQL running on localhost:3306, database: shop
  - PostgreSQL running on localhost:5432, database: shop, schema: public
  - Both have an `orders` table with columns: id (PK), revenue (numeric), created_at (date)

Run:
  cd backend
  python example_mysql_postgres.py
"""

import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from connectors.mysql import MySQLConnector
from connectors.postgres import PostgresConnector
import validators.row_count as vc_row
import validators.pk_integrity as vc_pk
import validators.aggregates as vc_agg
import validators.null_rate as vc_null
import validators.schema_compare as vc_schema
from datetime import datetime

# --- Connection configs ---
MYSQL_CONFIG = {
    "type": "mysql",
    "host": "localhost",
    "port": 3306,
    "database": "shop",
    "username": "root",
    "password": "password",
    "timeout": 30,
}

POSTGRES_CONFIG = {
    "type": "postgres",
    "host": "localhost",
    "port": 5432,
    "database": "shop",
    "schema": "public",
    "username": "postgres",
    "password": "password",
    "timeout": 30,
}

SRC_TABLE = "orders"
TGT_TABLE = "orders"
PK_COL = "id"
NUMERIC_COL = "revenue"
DATE_COL = "created_at"
DATE_START = "2024-01-01"
DATE_END = "2024-12-31"


def main():
    src = MySQLConnector(MYSQL_CONFIG)
    tgt = PostgresConnector(POSTGRES_CONFIG)

    print("Testing connections...")
    assert src.test_connection(), "MySQL connection failed"
    assert tgt.test_connection(), "PostgreSQL connection failed"
    print("  Both connections OK\n")

    kw = dict(date_col=DATE_COL, date_start=DATE_START, date_end=DATE_END)

    print("1. Schema Comparison")
    schema = vc_schema.run(src, tgt, SRC_TABLE, TGT_TABLE)
    print(f"   Passed: {schema['passed']}")
    if schema["type_mismatches"]:
        for m in schema["type_mismatches"]:
            print(f"   Type mismatch: {m['column']} — {m['source_type']} vs {m['target_type']}")

    print("\n2. Row Count")
    rc = vc_row.run(src, tgt, SRC_TABLE, TGT_TABLE, **kw)
    print(f"   Source: {rc['source']:,}  Target: {rc['target']:,}  Delta: {rc['delta']:,}  Passed: {rc['passed']}")

    print("\n3. PK Integrity")
    pk = vc_pk.run(src, tgt, SRC_TABLE, TGT_TABLE, PK_COL, **kw)
    print(f"   Missing in target: {pk['missing_in_target']}  Missing in source: {pk['missing_in_source']}  Passed: {pk['passed']}")

    print("\n4. Aggregate Check")
    agg = vc_agg.run(src, tgt, SRC_TABLE, TGT_TABLE, NUMERIC_COL, **kw)
    for metric, vals in agg["checks"].items():
        print(f"   {metric}: src={vals['source']}  tgt={vals['target']}  delta={vals['delta']}  passed={vals['passed']}")

    print("\n5. Null Rate")
    nr = vc_null.run(src, tgt, SRC_TABLE, TGT_TABLE, **kw)
    for col, vals in nr["columns"].items():
        print(f"   {col}: src={vals['source_null_rate']:.2%}  tgt={vals['target_null_rate']:.2%}  passed={vals['passed']}")

    # Build result for report
    result = {
        "src_table": SRC_TABLE,
        "tgt_table": TGT_TABLE,
        "schema": schema,
        "row_count": rc,
        "pk_integrity": pk,
        "aggregates": agg,
        "null_rate": nr,
    }
    result["passed"] = all(result[k]["passed"] for k in ["schema", "row_count", "pk_integrity", "aggregates", "null_rate"])

    # Generate markdown report
    from routers.report import generate_report
    from routers.report import ReportRequest
    report_md = generate_report(ReportRequest(results=[result]))
    report_file = f"validation_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.md"
    with open(report_file, "w") as f:
        f.write(report_md)
    print(f"\nReport saved to: {report_file}")

    src.close()
    tgt.close()


if __name__ == "__main__":
    main()
