# Davy v2 — Data Validation Tool

A web-based tool to validate data consistency between two heterogeneous databases. 

> Currently supports: MySQL, PostgreSQL, BigQuery, and Databricks.

---

## Screenshots

#### Overview Page
![Overview](docs/overview.png)

#### Validations Page
![Validations](docs/validations.png)

#### Results Page
![Results](docs/results.png)

---

## Features

- Compare tables across different database types (e.g. MySQL vs PostgreSQL)
- 5 validation methods: schema, row count, PK integrity, aggregates, null rate
- Optional date range filter per table pair
- Schema preview (fetch live column info from connected DB)
- Generate validation reports in Markdown format

---

## Project Structure

```
davy/
├── backend/
│   ├── main.py                    # FastAPI entry point
│   ├── storage.py                 # Encrypted connection config storage
│   ├── requirements.txt
│   ├── connectors/
│   │   ├── base.py                # Abstract connector interface
│   │   ├── mysql.py
│   │   ├── postgres.py
│   │   ├── bigquery.py
│   │   └── databricks.py
│   ├── validators/
│   │   ├── row_count.py
│   │   ├── pk_integrity.py
│   │   ├── aggregates.py
│   │   ├── null_rate.py
│   │   └── schema_compare.py
│   ├── routers/
│   │   ├── connections.py         # CRUD + test connection
│   │   ├── tables.py              # List tables + fetch schema
│   │   ├── validate.py            # Run all validators
│   │   └── report.py              # Generate markdown report
│   └── example_mysql_postgres.py  # Runnable example
├── frontend/
│   ├── src/
│   │   ├── App.tsx                # Router + nav bar
│   │   ├── main.tsx               # Entry point
│   │   ├── lib/
│   │   │   ├── types.ts           # TypeScript interfaces
│   │   │   └── api.ts             # Axios API client
│   │   ├── store/
│   │   │   └── connections.ts     # Zustand connection store
│   │   ├── pages/
│   │   │   ├── ConnectionsPage.tsx  # Connection CRUD + test
│   │   │   └── ValidationPage.tsx   # Full validation workflow
│   │   └── components/
│   │       ├── ConnectionForm.tsx    # Dynamic form per DB type
│   │       ├── SchemaPreview.tsx     # Column/type/nullable table
│   │       └── ValidationResults.tsx # Summary + detail results
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── docs/                          # Screenshots and documentation assets
├── dev/                           # Seed SQLs and test DB docker-compose
├── secrets/                       # Credentials (not committed)
└── docker-compose.yml
```

---

## Getting Started

### Prerequisites

- Python 3.12+
- Node.js 18+
- MySQL and/or PostgreSQL running locally (for the example)

### Setup

```bash
# Clone the repo and navigate to project
cd davy_v2

# Create and activate virtual environment
python3 -m venv davy_v2_venv
source davy_v2_venv/bin/activate

# Install backend dependencies
pip install -r backend/requirements.txt

# Install frontend dependencies
cd frontend
npm install
cd ..
```

### Run the API

```bash
cd backend
uvicorn main:app --reload
```

API will be available at `http://localhost:8000`.
Interactive docs at `http://localhost:8000/docs`.

### Run the Frontend

```bash
cd frontend
npm run dev
```

UI will be available at `http://localhost:5173`.

---

## Frontend

Built with React + TypeScript, Tailwind CSS, Zustand, and Axios.

### Pages

- **Connections** (`/`) — Create, edit, delete, and test database connections. The form dynamically shows fields based on the selected DB type (MySQL/PG: host/port/user/pass, BigQuery: project/dataset/service account upload, Databricks: host/token/http_path).
- **Validation** (`/validate`) — Full validation workflow:
  1. Select source and target connections
  2. Fetch and select tables (with inline schema preview)
  3. Configure each table pair (PK column, numeric column, optional date filter)
  4. Run all 5 validation checks
  5. View results inline (✅/❌ summary + expandable detail per pair)
  6. Download markdown report

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/connections` | List all saved connections |
| POST | `/connections` | Create a new connection |
| PUT | `/connections/{id}` | Update a connection |
| DELETE | `/connections/{id}` | Delete a connection |
| POST | `/connections/{id}/test` | Test a connection |
| GET | `/connections/{id}/tables` | List tables for a connection |
| GET | `/connections/{id}/tables/{table}/schema` | Fetch table schema |
| POST | `/validate` | Run validation on table pairs |
| POST | `/report` | Generate markdown report from results |

---

## Validation Methods

| # | Method | What it checks |
|---|---|---|
| 1 | Schema Comparison | Column names, data types, nullable flags |
| 2 | Row Count | Total row count match |
| 3 | PK Integrity | PKs missing in source or target |
| 4 | Aggregate Checksum | SUM, MIN, MAX, AVG, COUNT(DISTINCT) on numeric column |
| 5 | Null Rate | Null rate per column within ±0.1% tolerance |

Recommended flow: **Schema → Row Count → PK Integrity → Aggregates → Null Rate**

---

## Connection Config Fields

| Field | MySQL/PG | BigQuery | Databricks |
|---|---|---|---|
| name | ✓ | ✓ | ✓ |
| host | ✓ | — | ✓ |
| port | ✓ | — | — |
| database | ✓ | ✓ (project ID) | ✓ |
| schema | ✓ | ✓ (dataset) | ✓ |
| username | ✓ | — | token |
| password | ✓ | — | — |
| service_account_json | — | ✓ | — |
| http_path | — | — | ✓ |

Credentials are stored encrypted (Fernet) in `.davy_connections.json` locally.

---

## Example: MySQL vs PostgreSQL

Edit connection credentials in `backend/example_mysql_postgres.py`, then run:

```bash
cd backend
python example_mysql_postgres.py
```

This will:
1. Connect to both databases
2. Run all 5 validation checks on the `orders` table with a date filter
3. Save a markdown report as `validation_report_<timestamp>.md`

---

## Validate via API

### 1. Create connections

```bash
curl -X POST http://localhost:8000/connections \
  -H "Content-Type: application/json" \
  -d '{
    "name": "MySQL Source",
    "type": "mysql",
    "host": "localhost",
    "port": 3306,
    "database": "shop",
    "schema_name": "shop",
    "username": "root",
    "password": "password"
  }'
```

```bash
curl -X POST http://localhost:8000/connections \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Postgres Target",
    "type": "postgres",
    "host": "localhost",
    "port": 5432,
    "database": "shop",
    "schema_name": "public",
    "username": "postgres",
    "password": "password"
  }'
```

### 2. Run validation

```bash
curl -X POST http://localhost:8000/validate \
  -H "Content-Type: application/json" \
  -d '{
    "pairs": [{
      "src_conn_id": "<mysql-conn-id>",
      "tgt_conn_id": "<postgres-conn-id>",
      "src_table": "orders",
      "tgt_table": "orders",
      "pk_col": "id",
      "numeric_col": "revenue",
      "date_col": "created_at",
      "date_start": "2024-01-01",
      "date_end": "2024-12-31"
    }]
  }'
```

### 3. Generate report

Pass the `results` array from the validate response into:

```bash
curl -X POST http://localhost:8000/report \
  -H "Content-Type: application/json" \
  -d '{"results": [<paste results here>]}'
```

Returns a markdown string ready to save as `.md`.

---

## Security Notes

- Passwords are never returned by the API (stripped from all responses)
- Credentials are encrypted at rest using Fernet symmetric encryption
- The encryption key is stored in `.davy.key` — keep this file private and out of version control

Add to `.gitignore`:
```
.davy.key
.davy_connections.json
```
