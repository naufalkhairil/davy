# Data Validation Tool — Design Document

## Overview

A tool to validate data consistency by comparing aggregated metrics between two database sources (e.g. Databricks vs BigQuery). Discrepancies are flagged based on configurable thresholds.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                      CONNECTION REGISTRY                            │
│                        (PostgreSQL)                                 │
│   Stores named connection configs: type, host, credentials, etc.   │
└──────────┬──────────────────────────────────┬───────────────────────┘
           │ read conn A                      │ read conn B
           ▼                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         ORCHESTRATOR                                │
│              python validate.py --date 2026-04-23                  │
│                    --source databricks_prod                         │
│                    --target bigquery_prod                           │
│                    --tables transactions,orders,users               │
└──────────┬──────────────────────────────────┬───────────────────────┘
           │ trigger                          │ trigger
           ▼                                  ▼
┌──────────────────────┐          ┌───────────────────────────────────┐
│     DATABRICKS       │          │           BIGQUERY                │
│                      │          │                                   │
│  Run aggregation SQL │          │  Run aggregation SQL              │
│  (COUNT, SUM, MIN,   │          │  (COUNT, SUM, MIN,                │
│   MAX, NULL count,   │          │   MAX, NULL count,                │
│   distinct count)    │          │   distinct count)                 │
│                      │          │                                   │
│  → snapshot_A.json   │          │  → snapshot_B.json                │
└──────────┬───────────┘          └───────────────────┬───────────────┘
           │                                          │
           └──────────────────┬───────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       COMPARISON ENGINE                             │
│                                                                     │
│  For each column metric:                                            │
│  • Absolute diff  =  A - B                                          │
│  • Relative diff  =  (A - B) / A  × 100%                           │
│  • Pass / Warn / Fail  based on threshold config                    │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        RESULT STORE                                 │
│                        (PostgreSQL)                                 │
│   Stores run_id, table_name, metric, source_val, target_val, diff   │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       REPORTING / ALERT                             │
│   • Dashboard (Grafana / Metabase / Looker)                         │
│   • Slack / email alert on Fail                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Aggregation Query Template

Each source runs the same SQL template per table:

```sql
SELECT
  COUNT(*)                        AS row_count,
  COUNT(DISTINCT <pk_col>)        AS distinct_keys,
  SUM(<amount_col>)               AS total_amount,
  MIN(<date_col>)                 AS min_date,
  MAX(<date_col>)                 AS max_date,
  SUM(CASE WHEN <col> IS NULL
      THEN 1 ELSE 0 END)          AS null_count
FROM <table>
WHERE <partition_filter>
```

Output is a flat JSON snapshot — small, cheap to transfer, easy to diff.

---

## Threshold Config

```yaml
tables:
  - name: transactions
    partition_col: txn_date
    metrics:
      row_count:    { warn: 0.01, fail: 0.05 }   # 1% warn, 5% fail
      total_amount: { warn: 0.001, fail: 0.01 }   # tighter for money
      null_count:   { warn: 0, fail: 0 }           # zero tolerance
```

---

## Connection Registry (PostgreSQL)

Stores named connection configs so the orchestrator can look them up by name at runtime instead of hardcoding credentials.

```sql
CREATE TABLE connections (
    id          SERIAL PRIMARY KEY,
    name        TEXT NOT NULL UNIQUE,          -- e.g. "databricks_prod", "bigquery_prod"
    type        TEXT NOT NULL,                 -- "databricks" | "bigquery" | "snowflake" ...
    config      JSONB NOT NULL,                -- host, port, database, credentials, etc.
    created_at  TIMESTAMPTZ DEFAULT now(),
    updated_at  TIMESTAMPTZ DEFAULT now()
);
```

The `config` JSONB column holds connector-specific fields:

```json
// Databricks
{ "host": "...", "http_path": "...", "token": "..." }

// BigQuery
{ "project": "...", "dataset": "...", "credentials_json": "..." }
```

Sensitive values (tokens, keys) should be stored as references to a secrets manager (e.g. AWS Secrets Manager path or GCP Secret name) rather than plaintext.

---

## Technology Decisions

### Language: Python

The bottleneck is I/O (waiting for query results from Databricks and BigQuery), not CPU. Python handles this well and has the best SDK ecosystem:

- `databricks-sql-connector` — official
- `google-cloud-bigquery` — official

Go would only be preferable for CPU-bound, high-throughput, or single-binary distribution scenarios — none of which apply here.

### Orchestrator: Python CLI

The script is invoked directly with flag arguments — no external scheduler needed for MVP:

```
python validate.py --date 2026-04-23 \
                   --source databricks_prod \
                   --target bigquery_prod \
                   --tables transactions,orders,users \
                   --config thresholds.yaml
```

| Flag | Description |
|---|---|
| `--date` | Partition date to validate |
| `--source` | Named connection (source) from registry |
| `--target` | Named connection (target) from registry |
| `--tables` | Comma-separated list of tables (default: all) |
| `--config` | Path to threshold config YAML |

Can be scheduled via cron or any external scheduler without modification.

### Broker: None for MVP (async Python)

| Option | When to use |
|---|---|
| `asyncio` / `ThreadPoolExecutor` | MVP — single machine, simple setup |
| Celery + Redis | Small cluster, need task monitoring |
| Kafka | Distributed platform, multiple teams, need replay/audit |

For MVP, Kafka and Celery are overkill. The goal is to validate multiple tables concurrently while waiting for others to finish — Python's async is sufficient.

---

## MVP Concurrency Model

```python
from concurrent.futures import ThreadPoolExecutor

tables = ["transactions", "orders", "users"]

with ThreadPoolExecutor(max_workers=10) as executor:
    futures = [executor.submit(validate_table, t) for t in tables]
    results = [f.result() for f in futures]
```

- Multiple tables are validated in parallel
- Each worker fetches aggregations from both sources and runs the comparison
- Results are collected once all workers finish
- No broker infrastructure needed

---

## Design Principles

- **Aggregation only** — no row-level data leaves the source (lightweight + privacy-safe)
- **Partition-aware** — always filter by date/partition to compare apples to apples
- **Config-driven thresholds** — different tolerance per metric
- **Idempotent runs** — re-running the same date produces the same result, safe to backfill
- **Pluggable connectors** — easy to add Snowflake, Redshift, etc. later

---

## Future Considerations

- Upgrade broker to **Celery + Redis** when scaling to multiple machines
- Upgrade to **Kafka** when becoming a platform used by multiple teams
- Add a dashboard (Grafana / Metabase) for historical validation trends
- Add Slack/email alerting on `FAIL` status
