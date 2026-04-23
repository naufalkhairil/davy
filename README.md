# Davy — Data Validation Tool

Validates data consistency by comparing aggregated metrics between two database sources. Discrepancies are flagged based on configurable thresholds.

## How it works

1. Looks up source and target connection configs from a PostgreSQL registry
2. Runs aggregation SQL (`COUNT`, `SUM`, `MIN`, `MAX`, `NULL count`) on both sources in parallel
3. Compares metrics and evaluates `PASS / WARN / FAIL` against per-metric thresholds
4. Stores results in PostgreSQL

## Setup

**Prerequisites:** Python 3.11+, PostgreSQL

```bash
pip install -r requirements.txt
```

Create the DB schema (once):

```bash
export REGISTRY_DSN="postgresql://user:pass@localhost:5432/davy"
psql $REGISTRY_DSN < schema.sql
```

## Usage

### Validate

```bash
python davy.py validate \
  --source pg_source \
  --target mysql_target \
  --tables '[
    {"name": "transactions", "partition_col": "txn_date", "pk_col": "txn_id", "amount_col": "amount"},
    {"name": "orders",       "partition_col": "order_date", "pk_col": "order_id", "amount_col": "amount",
     "metrics": {"row_count": {"warn": 0.01, "fail": 0.05}, "null_count": {"warn": 0, "fail": 0}}}
  ]'
```

| Flag | Description |
|---|---|
| `--date` | Partition date (YYYY-MM-DD). Defaults to today |
| `--source` | Source connection name from registry |
| `--target` | Target connection name from registry |
| `--tables` | JSON array of table configs (see below) |

**Table config fields:**

| Field | Required | Default | Description |
|---|---|---|---|
| `name` | ✓ | — | Table name |
| `partition_col` | ✓ | — | Column used to filter by date |
| `pk_col` | | `id` | Primary key column for distinct count |
| `amount_col` | | `amount` | Numeric column for SUM aggregation |
| `metrics` | | see below | Per-metric warn/fail thresholds |

**Default metrics** (applied when `metrics` is omitted):

```json
{
  "row_count":    { "warn": 0.01,  "fail": 0.05  },
  "total_amount": { "warn": 0.001, "fail": 0.01  },
  "null_count":   { "warn": 0,     "fail": 0     }
}
```

Thresholds are relative differences (e.g. `0.01` = 1%). Any metric without a threshold entry defaults to `PASS`.

### Manage connections

```bash
# Register a connection
python davy.py connection add --name pg_source --type postgresql --config '{"dsn":"postgresql://user:pass@localhost:5433/source_db"}'
python davy.py connection add --name mysql_target --type mysql --config '{"host":"localhost","port":3306,"user":"davy","password":"davy","database":"target_db"}'

# List / delete
python davy.py connection list
python davy.py connection delete --name pg_source
```

| `--type` | Required config fields |
|---|---|
| `postgresql` | `dsn` |
| `mysql` | `host`, `port`, `user`, `password`, `database` |
| `databricks` | `host`, `http_path`, `token` |
| `bigquery` | `project`, `dataset`, `credentials_json` |

> Store tokens/keys as references to a secrets manager rather than plaintext.

## Adding a connector

1. Subclass `internal/connector/base.py:BaseConnector` and implement `fetch_snapshot`
2. Register the new type in `internal/connector/factory.py:build_connector`

## Environment variables

| Variable | Description |
|---|---|
| `REGISTRY_DSN` | PostgreSQL DSN for the connection registry and result store |

## Local dev (Docker)

Start the registry and example databases:

```bash
# Start registry first (creates davy_network)
docker compose up -d

# Start example source/target databases
docker compose -f docker-compose.dev.yml up -d
```

| Service | Port | Purpose |
|---|---|---|
| `postgres_registry` | 5432 | Registry + result store |
| `postgres_source` | 5433 | Example source (PostgreSQL) |
| `mysql_target` | 3306 | Example target (MySQL) |

Register the dev connections:

```bash
export REGISTRY_DSN="postgresql://davy:davy@localhost:5432/davy"

python davy.py connection add --name pg_source    --type postgresql --config '{"dsn":"postgresql://davy:davy@localhost:5433/source_db"}'
python davy.py connection add --name mysql_target --type mysql      --config '{"host":"localhost","port":3306,"user":"davy","password":"davy","database":"target_db"}'
```

Run validation against the example tables:

```bash
python davy.py validate \
  --source pg_source \
  --target mysql_target \
  --tables '[
    {"name": "transactions", "partition_col": "txn_date",  "pk_col": "txn_id",   "amount_col": "amount"},
    {"name": "orders",       "partition_col": "order_date","pk_col": "order_id", "amount_col": "amount"}
  ]'
```

Expected: `transactions` → all **PASS**, `orders` → `row_count` and `null_count` → **FAIL**.