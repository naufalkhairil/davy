-- transactions: 1000 rows, no nulls (valid — matches source exactly)
CREATE TABLE transactions (
    txn_id      INT AUTO_INCREMENT PRIMARY KEY,
    txn_date    DATE           NOT NULL,
    amount      DECIMAL(12,2)  NOT NULL,
    description VARCHAR(255)
);

DELIMITER $$
CREATE PROCEDURE seed_transactions()
BEGIN
    DECLARE i INT DEFAULT 1;
    WHILE i <= 1000 DO
        INSERT INTO transactions (txn_date, amount, description)
        VALUES ('2026-04-23', i, CONCAT('txn-', i));
        SET i = i + 1;
    END WHILE;
END$$
DELIMITER ;
CALL seed_transactions();
DROP PROCEDURE seed_transactions;

-- orders: 920 rows, no nulls (invalid — 8% fewer rows than source, exceeds 5% fail threshold)
CREATE TABLE orders (
    order_id    INT AUTO_INCREMENT PRIMARY KEY,
    order_date  DATE           NOT NULL,
    amount      DECIMAL(12,2),
    description VARCHAR(255)
);

DELIMITER $$
CREATE PROCEDURE seed_orders()
BEGIN
    DECLARE i INT DEFAULT 1;
    WHILE i <= 920 DO
        INSERT INTO orders (order_date, amount, description)
        VALUES ('2026-04-23', ROUND(RAND() * 500, 2), CONCAT('order-', i));
        SET i = i + 1;
    END WHILE;
END$$
DELIMITER ;
CALL seed_orders();
DROP PROCEDURE seed_orders;
