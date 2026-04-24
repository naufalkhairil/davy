# Product Requirements Document: Data Validation Tool

**Version:** 1.0
**Date:** April 24, 2026
**Status:** Draft

---

## 1. Overview

A web-based tool that validates data consistency between two heterogeneous databases (MySQL, PostgreSQL, BigQuery, Databricks). Users configure connections, select tables, define validation keys, and generate markdown reports.

---

## 2. Goals

- Detect data discrepancies between source and target databases
- Support cross-platform database comparisons
- Provide actionable validation reports
- Minimize manual SQL effort for data engineers

---

## 3. Supported Database Connectors

| Database | Phase |
|---|---|
| MySQL | 1 |
| PostgreSQL | 1 |
| BigQuery | 1 |
| Databricks | 1 |

---

## 4. Validation Methods

The following methods are recommended for statistically valid and practical validation:

### 4.1 Row Count Check
- Compare total row counts between source and target
- Fast, first-pass check
- **Valid when:** counts match exactly

### 4.2 Aggregate Checksum (Recommended primary method)
- For each numeric column: compare `SUM`, `MIN`, `MAX`, `AVG`, `COUNT(DISTINCT)`
- Catches value drift, truncation, and precision loss
- **Valid when:** all aggregates match within tolerance (configurable, default 0%)

### 4.3 Primary Key Integrity Check
- Find PKs in source but missing in target (and vice versa)
- Uses `EXCEPT` / `NOT IN` / anti-join depending on DB dialect
- **Valid when:** symmetric difference is empty

### 4.4 Null Rate Check
- Compare `COUNT(NULL) / COUNT(*)` per column
- Detects ETL null-filling issues
- **Valid when:** null rates match within ±0.1% tolerance

### 4.5 Schema Comparison
- Compare column names, data types, nullable flags between source and target
- **Valid when:** schemas are structurally equivalent (type mapping aware, e.g., `INT` vs `INTEGER`)

> **Recommended validation flow:** Schema Check → Row Count → PK Integrity → Aggregate Checksum → Null Rate

---

## 5. Features

### 5.1 Connections Page

**Purpose:** Store and manage database connection credentials.

**Fields per connection:**

| Field | MySQL/PG | BigQuery | Databricks |
|---|---|---|---|
| Connection Name | ✓ | ✓ | ✓ |
| Host / Server | ✓ | — | ✓ |
| Port | ✓ | — | — |
| Database / Project ID | ✓ | ✓ | ✓ |
| Schema / Dataset | ✓ | ✓ | ✓ |
| Username | ✓ | — | token |
| Password | ✓ | — | — |
| Service Account JSON | — | ✓ (upload button) | — |
| HTTP Path | — | — | ✓ |

**Behaviors:**
- BigQuery: Service Account JSON is provided via an upload button; the file content is parsed and stored (never stored as raw file on disk)
- Test connection button with live feedback (success/error message)
- Connections saved locally (encrypted at rest, phase 1: local config file)
- Edit and delete existing connections

---

### 5.2 Validation Page

**Layout:** Two-panel side-by-side (Source | Target)

**Step 1 — Select Connections**
- Dropdown to pick source connection and target connection
- Connections can be different database types

**Step 2 — Select Tables**
- After connection selected, fetch available tables/views from the database
- Multi-select table list (checkbox)
- Each selected table creates a validation pair row

**Step 3 — Configure Each Table Pair**

Per table row, user inputs:

| Input | Description |
|---|---|
| Source Table | Auto-filled from selection |
| Target Table | Auto-filled or manually mapped if names differ |
| Primary Key Column | Text input (single column, phase 1) |
| Numeric Column | Text input (1 column for aggregate validation) |
| Date Column | Text input — column name to apply date filter on (optional) |
| Date Filter | Date range picker (start date, end date) — optional; if empty, no filter applied (select all rows) |

**Step 4 — Schema Preview**
- "Fetch Schema" button per table
- Displays column name, data type, nullable in a collapsible panel
- Helps user identify correct PK and numeric columns
- Schema fetched via live query to the connected database

**Step 5 — Run Validation**
- "Run Validation" button triggers all selected validation methods
- Progress indicator per table pair
- Results displayed inline: pass ✅ / fail ❌ / warning ⚠️ per check

---

### 5.3 Validation Report (Phase 1)

**Format:** Markdown (`.md` file download)

**Report structure:**

```
# Data Validation Report
Generated: <timestamp>

## Summary
| Table Pair | Row Count | PK Integrity | Aggregates | Null Rate | Schema | Status |
|---|---|---|---|---|---|---|
| orders (src) vs orders (tgt) | ✅ | ✅ | ❌ | ✅ | ✅ | FAIL |

## Detail: orders
### Row Count
- Source: 1,024,300
- Target: 1,024,298
- Delta: 2 rows

### Primary Key Integrity
- Missing in target: 2 PKs
- Missing in source: 0 PKs

### Aggregate Check (column: revenue)
- SUM Source: 9,823,441.00 | Target: 9,823,200.00 | Delta: 241.00 ❌
- MAX Source: 9,999.00 | Target: 9,999.00 ✅
...

### Null Rate
...

### Schema Comparison
...
```

---

## 6. Technical Considerations

- **Query translation layer:** Abstract SQL dialects per DB type (e.g., `LIMIT` vs `FETCH FIRST`, `EXCEPT` vs `MINUS`)
- **Credentials security:** Never log credentials; encrypt stored configs
- **Large tables:** Aggregate checks run server-side (push-down queries), no full data transfer
- **Timeout handling:** Configurable query timeout per connection (default 120s)
- **Type mapping:** Maintain a cross-DB type equivalence map for schema comparison (e.g., `BIGINT` ↔ `INT64`)

---

## 7. Out of Scope (Phase 1)

- Row-level diff (full data comparison)
- Scheduling / automated runs
- Multi-column primary keys
- More than 1 numeric column per validation run
- User authentication / multi-user support
- Cloud deployment

---

## 8. Success Metrics

- Validation run completes in < 60s for tables up to 100M rows (aggregate push-down)
- Schema fetch completes in < 5s
- Report generation < 2s after validation completes
- Zero false positives on identical datasets

---

## 9. Phases

| Phase | Scope |
|---|---|
| Phase 1 | Connections, validation page, 5 validation methods, markdown report |
| Phase 2 | Scheduling, multi-column PK, HTML/PDF report, row-level sampling |
| Phase 3 | Auth, team sharing, historical run tracking |

---

## 10. Tech Stack Architecture

### Backend — Python

| Concern | Library | Reason |
|---|---|---|
| API framework | **FastAPI** | Async support, auto OpenAPI docs, fast |
| MySQL connector | `mysql-connector-python` | Official, stable |
| PostgreSQL connector | `psycopg2` | Standard choice |
| BigQuery connector | `google-cloud-bigquery` | Official Google SDK |
| Databricks connector | `databricks-sql-connector` | Official Databricks SDK |
| Credential encryption | `cryptography` (Fernet) | Symmetric encryption for stored configs |
| Config storage | JSON file + Fernet encryption | Simple, no DB needed for phase 1 |
| Report generation | Plain string templating | Markdown is just text, no lib needed |

### Frontend

| Concern | Library | Reason |
|---|---|---|
| Framework | **React + TypeScript** | Component-based, good for two-panel layout |
| UI components | **shadcn/ui + Tailwind CSS** | Clean, minimal, no heavy UI framework |
| State management | **Zustand** | Lightweight, enough for this app's complexity |
| Date picker | `react-day-picker` | Lightweight date range picker |
| HTTP client | `axios` | Simple API calls to FastAPI |

### Architecture Diagram

```
┌─────────────────────────────────────────┐
│              Browser (React)            │
│  ┌──────────┐  ┌────────────────────┐   │
│  │Connections│  │  Validation Page   │   │
│  │   Page   │  │ (2-panel + report) │   │
│  └────┬─────┘  └────────┬───────────┘   │
└───────┼─────────────────┼───────────────┘
        │   REST (JSON)   │
┌───────▼─────────────────▼───────────────┐
│           FastAPI (Python)              │
│  /connections  CRUD + test connection   │
│  /tables       list tables from DB      │
│  /schema       fetch table schema       │
│  /validate     run validation checks    │
│  /report       generate markdown        │
└───┬──────────┬──────────┬──────────┬────┘
    │          │          │          │
 MySQL     Postgres   BigQuery  Databricks
```

### Project Structure

```
davy_v2/
├── backend/
│   ├── main.py                  # FastAPI app entry
│   ├── routers/
│   │   ├── connections.py
│   │   ├── tables.py
│   │   ├── schema.py
│   │   ├── validate.py
│   │   └── report.py
│   ├── connectors/
│   │   ├── base.py              # Abstract connector interface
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
│   ├── storage.py               # Encrypted config read/write
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── pages/
    │   │   ├── Connections.tsx
    │   │   └── Validation.tsx
    │   ├── components/
    │   │   ├── ConnectionForm.tsx
    │   │   ├── TablePairRow.tsx
    │   │   └── SchemaPreview.tsx
    │   └── store/               # Zustand stores
    └── package.json
```

### Key Design Decisions

- **Abstract connector base class** — each DB connector implements `list_tables()`, `fetch_schema()`, `execute_query()` so validators are DB-agnostic
- **Push-down queries** — all validation SQL runs on the remote DB, no data pulled to backend
- **No database for phase 1** — connections stored as encrypted JSON file locally; simple enough for single-user phase 1
- **FastAPI async** — schema fetches and validation queries run concurrently per table pair using `asyncio`
