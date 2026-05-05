import os
from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from routers import connections, tables, validate, report, chat, setup, history
import database

app = FastAPI(title="Davy Data Validation API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paths that don't require DB setup
SETUP_EXEMPT = {"/setup/status", "/setup/test", "/setup", "/docs", "/openapi.json"}


@app.middleware("http")
async def require_db_setup(request: Request, call_next):
    path = request.url.path
    if path in SETUP_EXEMPT or path.startswith("/setup"):
        return await call_next(request)
    if not database.is_configured():
        return JSONResponse(status_code=503, content={"detail": "Database not configured. Complete setup first."})
    return await call_next(request)


app.include_router(setup.router)
app.include_router(connections.router)
app.include_router(tables.router)
app.include_router(validate.router)
app.include_router(report.router)
app.include_router(chat.router)
app.include_router(history.router)
