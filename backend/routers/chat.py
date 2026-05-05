import os
from concurrent.futures import ThreadPoolExecutor
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from openai import OpenAI
from storage import get_connection_by_id
from connectors import get_connector
from connectors.bigquery import BigQueryConnector

router = APIRouter(prefix="/chat", tags=["chat"])

DB_TYPE_LABELS = {
    "mysql": "MySQL",
    "postgres": "PostgreSQL",
    "bigquery": "Google BigQuery",
    "databricks": "Databricks SQL",
}


def _get_llm_client() -> tuple[OpenAI, str]:
    """Return (OpenAI client, model) from env. Supports OpenAI or Gemini."""
    gemini_key = os.environ.get("GEMINI_API_KEY", "")
    openai_key = os.environ.get("OPENAI_API_KEY", "")

    if gemini_key:
        base_url = os.environ.get("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai/")
        model = os.environ.get("AI_MODEL", "gemini-2.0-flash")
        return OpenAI(api_key=gemini_key, base_url=base_url), model
    elif openai_key:
        base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1")
        model = os.environ.get("AI_MODEL", "gpt-4o-mini")
        return OpenAI(api_key=openai_key, base_url=base_url), model
    else:
        raise HTTPException(400, "Set GEMINI_API_KEY or OPENAI_API_KEY in .env")

DB_TYPE_LABELS = {
    "mysql": "MySQL",
    "postgres": "PostgreSQL",
    "bigquery": "Google BigQuery",
    "databricks": "Databricks SQL",
}


class SideInfo(BaseModel):
    sql: str = ""
    row_count: int | None = None
    estimated_bytes: int | None = None
    db_type: str = ""
    error: str | None = None
    results: list[dict] = []


class ChatPreviewRequest(BaseModel):
    question: str
    src_connection_id: str
    src_table: str
    tgt_connection_id: str
    tgt_table: str


class ChatPreviewResponse(BaseModel):
    source: SideInfo
    target: SideInfo


class ChatExecuteRequest(BaseModel):
    src_sql: str
    src_connection_id: str
    tgt_sql: str
    tgt_connection_id: str


class ChatExecuteResponse(BaseModel):
    source: SideInfo
    target: SideInfo


class FixRequest(BaseModel):
    question: str
    connection_id: str
    table: str
    failed_sql: str
    error_message: str


def _get_conn(conn_id: str) -> dict:
    c = get_connection_by_id(conn_id)
    if not c:
        raise HTTPException(404, "Connection not found")
    cfg = dict(c)
    cfg["schema"] = cfg.pop("schema_name", cfg.get("schema", ""))
    return cfg


def _clean_sql(raw: str) -> str:
    import re
    sql = re.sub(r"<thought>.*?</thought>", "", raw, flags=re.DOTALL).strip()
    if sql.startswith("```"):
        sql = "\n".join(sql.split("\n")[1:])
    if sql.endswith("```"):
        sql = sql[: sql.rfind("```")].strip()
    return sql.strip()


def _generate_sql(question: str, config: dict, table: str, schema_rows: list[dict]) -> str:
    client, model = _get_llm_client()
    # print(f"Using AI model: {model}")
    schema_desc = "\n".join(f"  {r['column_name']} {r['data_type']} (nullable: {r.get('is_nullable', 'unknown')})" for r in schema_rows)
    db_label = DB_TYPE_LABELS.get(config["type"], config["type"])
    qualified_table = f"{config.get('schema', '')}.{table}" if config.get("schema") else table

    system = (
        f"You are a {db_label} SQL expert.\n\n"
        f"Database type: {db_label}\n"
        f"Table: {qualified_table}\n"
        f"Schema:\n{schema_desc}\n\n"
        f"Rules:\n"
        f"- Write a single SQL query using {db_label} syntax.\n"
        f"- Return ONLY the raw SQL, no markdown, no explanation.\n"
        f"- Limit results to 100 rows unless the user specifies otherwise.\n"
        f"- Only reference columns that exist in the schema above."
    )

    resp = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": question},
        ],
        temperature=0,
    )
    return _clean_sql(resp.choices[0].message.content)


def _preview_one(question: str, conn_id: str, table: str) -> SideInfo:
    config = _get_conn(conn_id)
    connector = get_connector(config)
    try:
        schema_rows = connector.fetch_schema(table)
        sql = _generate_sql(question, config, table, schema_rows)

        row_count = None
        try:
            rows = connector.execute_query(f"SELECT COUNT(*) AS cnt FROM ({sql}) _t")
            row_count = rows[0]["cnt"] if rows else None
        except Exception:
            pass

        estimated_bytes = None
        if isinstance(connector, BigQueryConnector):
            try:
                from google.cloud import bigquery as bq
                connector._connect()
                job = connector._client.query(sql, job_config=bq.QueryJobConfig(dry_run=True, use_query_cache=False))
                estimated_bytes = job.total_bytes_processed
            except Exception:
                pass

        return SideInfo(sql=sql, row_count=row_count, estimated_bytes=estimated_bytes, db_type=config["type"])
    except HTTPException:
        raise
    except Exception as e:
        return SideInfo(db_type=config.get("type", ""), error=str(e))
    finally:
        connector.close()


def _execute_one(sql: str, conn_id: str) -> SideInfo:
    config = _get_conn(conn_id)
    connector = get_connector(config)
    try:
        results = connector.execute_query(sql)
        return SideInfo(sql=sql, db_type=config["type"], results=results)
    except Exception as e:
        return SideInfo(sql=sql, db_type=config.get("type", ""), error=str(e))
    finally:
        connector.close()


@router.post("/preview", response_model=ChatPreviewResponse)
def chat_preview(body: ChatPreviewRequest):
    with ThreadPoolExecutor(max_workers=2) as pool:
        f_src = pool.submit(_preview_one, body.question, body.src_connection_id, body.src_table)
        f_tgt = pool.submit(_preview_one, body.question, body.tgt_connection_id, body.tgt_table)
    return ChatPreviewResponse(source=f_src.result(), target=f_tgt.result())


class SinglePreviewRequest(BaseModel):
    question: str
    connection_id: str
    table: str


class SingleExecuteRequest(BaseModel):
    sql: str
    connection_id: str


@router.post("/preview/one", response_model=SideInfo)
def chat_preview_one(body: SinglePreviewRequest):
    return _preview_one(body.question, body.connection_id, body.table)


@router.post("/execute/one", response_model=SideInfo)
def chat_execute_one(body: SingleExecuteRequest):
    return _execute_one(body.sql, body.connection_id)


@router.post("/execute", response_model=ChatExecuteResponse)
def chat_execute(body: ChatExecuteRequest):
    with ThreadPoolExecutor(max_workers=2) as pool:
        f_src = pool.submit(_execute_one, body.src_sql, body.src_connection_id)
        f_tgt = pool.submit(_execute_one, body.tgt_sql, body.tgt_connection_id)
    return ChatExecuteResponse(source=f_src.result(), target=f_tgt.result())


@router.get("/status")
def chat_status():
    if os.environ.get("GEMINI_API_KEY"):
        return {"enabled": True, "reason": None}
    if os.environ.get("OPENAI_API_KEY"):
        return {"enabled": True, "reason": None}
    return {"enabled": False, "reason": "Set GEMINI_API_KEY or OPENAI_API_KEY in the backend .env file to enable the Chat feature."}


def _fix_sql(question: str, config: dict, table: str, failed_sql: str, error_message: str) -> str:
    client, model = _get_llm_client()

    connector = get_connector(config)
    try:
        schema_rows = connector.fetch_schema(table)
    finally:
        connector.close()

    schema_desc = "\n".join(f"  {r['column_name']} {r['data_type']} (nullable: {r.get('is_nullable', 'unknown')})" for r in schema_rows)
    db_label = DB_TYPE_LABELS.get(config["type"], config["type"])
    qualified_table = f"{config.get('schema', '')}.{table}" if config.get("schema") else table

    system = (
        f"You are a {db_label} SQL expert.\n\n"
        f"Database type: {db_label}\n"
        f"Table: {qualified_table}\n"
        f"Schema:\n{schema_desc}\n\n"
        f"Rules:\n"
        f"- Write a single SQL query using {db_label} syntax.\n"
        f"- Return ONLY the raw SQL, no markdown, no explanation.\n"
        f"- Limit results to 100 rows unless the user specifies otherwise.\n"
        f"- Only reference columns that exist in the schema above."
    )

    resp = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": question},
            {"role": "assistant", "content": failed_sql},
            {"role": "user", "content": f"The query above failed with this error:\n{error_message}\n\nFix the query and return only the corrected SQL."},
        ],
        temperature=0,
    )
    return _clean_sql(resp.choices[0].message.content)


def _fix_and_execute(question: str, conn_id: str, table: str, failed_sql: str, error_message: str) -> SideInfo:
    config = _get_conn(conn_id)
    try:
        sql = _fix_sql(question, config, table, failed_sql, error_message)
    except HTTPException:
        raise
    except Exception as e:
        return SideInfo(sql=failed_sql, db_type=config.get("type", ""), error=str(e))

    connector = get_connector(config)
    try:
        results = connector.execute_query(sql)
        return SideInfo(sql=sql, db_type=config["type"], results=results)
    except Exception as e:
        return SideInfo(sql=sql, db_type=config.get("type", ""), error=str(e))
    finally:
        connector.close()


class ChatFixRequest(BaseModel):
    question: str
    src_connection_id: str
    src_table: str
    src_failed_sql: str
    src_error: str
    tgt_connection_id: str
    tgt_table: str
    tgt_failed_sql: str
    tgt_error: str


@router.post("/fix", response_model=ChatExecuteResponse)
def chat_fix(body: ChatFixRequest):
    with ThreadPoolExecutor(max_workers=2) as pool:
        f_src = pool.submit(
            _fix_and_execute if body.src_error else _execute_one,
            *([body.question, body.src_connection_id, body.src_table, body.src_failed_sql, body.src_error] if body.src_error else [body.src_failed_sql, body.src_connection_id])
        )
        f_tgt = pool.submit(
            _fix_and_execute if body.tgt_error else _execute_one,
            *([body.question, body.tgt_connection_id, body.tgt_table, body.tgt_failed_sql, body.tgt_error] if body.tgt_error else [body.tgt_failed_sql, body.tgt_connection_id])
        )
    return ChatExecuteResponse(source=f_src.result(), target=f_tgt.result())
