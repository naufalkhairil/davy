# Davy — Data Validation Tool

A web-based tool to validate data consistency between two heterogeneous databases. 

> Currently supports: MySQL, PostgreSQL, BigQuery, and Databricks.

---

## What's New

### Import / Export Validation Config
Validation configurations (connection IDs, table pairs, PK/numeric/date columns) can now be exported as JSON from the Overview page and re-imported on the Validations page. Importing fills in all form fields automatically — select connections, tables, and column mappings — so you can re-run a previous validation in one click without manual setup.

### LLM Chat Feature
A new **Chat** page lets you ask natural language questions about your data. Type a question (e.g. "What is the highest salary?"), and the LLM generates dialect-specific SQL for both your source and target databases. Results are shown side-by-side with an automatic comparison (row count, column match, cell-level diff). Requires `OPENAI_API_KEY` and `OPENAI_BASE_URL` environment variables — the page is hidden automatically if these are not set. See [LLM Configuration](#llm-configuration-for-chat-feature) for setup details.

---

## Screenshots

#### Overview Page
![Overview](docs/overview.png)

#### Validations Page
![Validations](docs/validations.png)

#### Results Page
![Results](docs/results.png)

#### Chat Page
![Chat](docs/chat_feature.gif)

---

## Features

- Compare tables across different database types (e.g. MySQL vs PostgreSQL)
- 5 validation methods: schema, row count, PK integrity, aggregates, null rate
- Real-time validation progress with step-by-step status
- Optional date range filter per table pair
- Schema preview (fetch live column info from connected DB)
- Generate validation reports in Markdown format
- Export/import validation configs as JSON for repeatable runs
- **Chat** — Ask natural language questions about your data, translated to SQL via LLM (side-by-side source vs target)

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

### LLM Configuration (for Chat feature)

The Chat page requires an OpenAI-compatible API. Set these environment variables before starting the backend:

```bash
export OPENAI_API_KEY="your-api-key"
export OPENAI_BASE_URL="https://api.openai.com/v1"  # or any OpenAI-compatible endpoint
```

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | API key for the LLM provider |
| `OPENAI_BASE_URL` | Base URL of the OpenAI-compatible API |

If these are not set, the Chat page will be hidden from the sidebar automatically.

The Chat feature works with any OpenAI-compatible API (OpenAI, Azure OpenAI, Anthropic via proxy, local models via Ollama/LiteLLM, etc.). The model is configured in `backend/routers/chat.py`.

### Run the Frontend

```bash
cd frontend
npm run dev
```

UI will be available at `http://localhost:5173`.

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
| POST | `/validate` | Run validation on table pairs (SSE streaming) |
| POST | `/report` | Generate markdown report from results |
| GET | `/chat/status` | Check if LLM is configured |
| POST | `/chat/preview` | Generate SQL from question (both sides) |
| POST | `/chat/execute` | Execute generated SQL (both sides) |
| POST | `/chat/fix` | AI-fix failed SQL and re-execute |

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
