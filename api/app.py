from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.routes import validate, connection

app = FastAPI(title="Davy")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(connection.router)
app.include_router(validate.router)
