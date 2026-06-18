import os
from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import connections, tables, validate, report, chat

app = FastAPI(title="Davy Data Validation API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(connections.router)
app.include_router(tables.router)
app.include_router(validate.router)
app.include_router(report.router)
app.include_router(chat.router)
