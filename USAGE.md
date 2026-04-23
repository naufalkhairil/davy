# Usage

```bash
python davy.py validate \
  --source '{
    "connection": "pg_source",
    "tables": [
      {
        "name": "transactions",
        "partition_col": "txn_date",
        "pk_col": "txn_id",
        "amount_col": "amount",
        "metrics": {
          "row_count":    { "warn": 0.01,  "fail": 0.05  },
          "total_amount": { "warn": 0.001, "fail": 0.01  },
          "null_count":   { "warn": 0,     "fail": 0     }
        }
      },
      {
        "name": "orders",
        "partition_col": "order_date",
        "pk_col": "order_id",
        "amount_col": "amount"
      }
    ]
  }' \
  --target '{
    "connection": "mysql_target",
    "tables": [
      {
        "name": "transactions",
        "partition_col": "txn_date",
        "pk_col": "txn_id",
        "amount_col": "amount"
      },
      {
        "name": "orders",
        "partition_col": "order_date",
        "pk_col": "order_id",
        "amount_col": "amount",
        "metrics": {
          "row_count":  { "warn": 0.01, "fail": 0.05 },
          "null_count": { "warn": 0,    "fail": 0    }
        }
      }
    ]
  }'

```

```json
{
  "source": {
    "connection": "pg_source",
    "tables": [
      {
        "name": "transactions",
        "partition_col": "txn_date",
        "pk_col": "txn_id",
        "amount_col": "amount"
      }
    ]
  },
  "target": {
    "connection": "mysql_target",
    "tables": [
      {
        "name": "transactions",
        "partition_col": "txn_date",
        "pk_col": "txn_id",
        "amount_col": "amount"
      }
    ]
  }
}
```