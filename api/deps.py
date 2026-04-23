import os
from functools import lru_cache

from internal.repository.connection_repo import ConnectionRepository
from internal.repository.result_repo import ResultRepository
from internal.usecase.connection import ConnectionUseCase
from internal.usecase.validate import ValidateUseCase


def _dsn() -> str:
    dsn = os.environ.get("REGISTRY_DSN")
    if not dsn:
        raise RuntimeError("REGISTRY_DSN environment variable not set")
    return dsn


def get_connection_uc() -> ConnectionUseCase:
    return ConnectionUseCase(ConnectionRepository(_dsn()))


def get_validate_uc() -> ValidateUseCase:
    dsn = _dsn()
    return ValidateUseCase(ConnectionRepository(dsn), ResultRepository(dsn))
