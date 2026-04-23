import psycopg2
import os


def save_results(run_id: str, run_date: str, table_name: str, comparisons: list[dict]):
    dsn = os.environ["REGISTRY_DSN"]
    with psycopg2.connect(dsn) as conn:
        with conn.cursor() as cur:
            for r in comparisons:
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
