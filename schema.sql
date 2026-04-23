CREATE TABLE IF NOT EXISTS connections (
    id          SERIAL PRIMARY KEY,
    name        TEXT NOT NULL UNIQUE,
    type        TEXT NOT NULL,
    config      JSONB NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT now(),
    updated_at  TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS validation_results (
    id              SERIAL PRIMARY KEY,
    run_id          TEXT NOT NULL,
    run_date        DATE NOT NULL,
    table_name      TEXT NOT NULL,
    metric          TEXT NOT NULL,
    source_val      NUMERIC,
    target_val      NUMERIC,
    source_ts_val TIMESTAMP,
    target_ts_val TIMESTAMP,
    abs_diff        NUMERIC,
    rel_diff        NUMERIC,
    status          TEXT NOT NULL,   -- PASS | WARN | FAIL
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_results_run_id ON validation_results(run_id);
CREATE INDEX IF NOT EXISTS idx_results_run_date ON validation_results(run_date);

CREATE TABLE IF NOT EXISTS validation_tables (
    id            SERIAL PRIMARY KEY,
    name          TEXT NOT NULL UNIQUE,
    partition_col TEXT NOT NULL,
    pk_col        TEXT NOT NULL DEFAULT 'id',
    amount_col    TEXT NOT NULL DEFAULT 'amount',
    metrics       JSONB NOT NULL DEFAULT '{"row_count":{"warn":0.01,"fail":0.05},"total_amount":{"warn":0.001,"fail":0.01},"null_count":{"warn":0,"fail":0}}',
    created_at    TIMESTAMPTZ DEFAULT now()
);
