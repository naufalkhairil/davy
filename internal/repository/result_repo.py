import psycopg2

DATE_METRICS = {"min_date", "max_date"}


class ResultRepository:
    def __init__(self, dsn: str):
        self._dsn = dsn

    def save(self, run_id: str, run_date: str, table_name: str, comparisons: list[dict]):
        with psycopg2.connect(self._dsn) as conn:
            with conn.cursor() as cur:
                for r in comparisons:
                    if r["metric"] in DATE_METRICS:
                        cur.execute(
                            """
                            INSERT INTO validation_results
                                (run_id, run_date, table_name, metric,
                                 source_ts_val, target_ts_val, status)
                            VALUES (%s, %s, %s, %s, %s, %s, %s)
                            """,
                            (
                                run_id, run_date, table_name, r["metric"],
                                r["source_val"], r["target_val"], r["status"],
                            ),
                        )
                    else:
                        cur.execute(
                            """
                            INSERT INTO validation_results
                                (run_id, run_date, table_name, metric,
                                 source_val, target_val, abs_diff, rel_diff, status)
                            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                            """,
                            (
                                run_id, run_date, table_name, r["metric"],
                                r["source_val"], r["target_val"],
                                r["abs_diff"], r["rel_diff"], r["status"],
                            ),
                        )
            conn.commit()
