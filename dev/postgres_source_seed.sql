-- transactions: 1000 rows, no nulls (valid case)
CREATE TABLE transactions (
    txn_id      SERIAL PRIMARY KEY,
    txn_date    DATE           NOT NULL,
    amount      NUMERIC(12,2)  NOT NULL,
    description TEXT
);

INSERT INTO transactions (txn_date, amount, description)
SELECT '2026-04-23', i, 'txn-' || i
FROM generate_series(1, 1000) AS i;

-- orders: 1000 rows, some nulls in amount (invalid case — target will have fewer rows + no nulls)
CREATE TABLE orders (
    order_id    SERIAL PRIMARY KEY,
    order_date  DATE           NOT NULL,
    amount      NUMERIC(12,2),
    description TEXT
);

INSERT INTO orders (order_date, amount, description)
SELECT
    '2026-04-23',
    CASE WHEN i % 20 = 0 THEN NULL ELSE ROUND((random() * 500)::numeric, 2) END,
    'order-' || i
FROM generate_series(1, 1000) AS i;
