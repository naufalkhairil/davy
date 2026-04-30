from abc import ABC, abstractmethod


class BaseConnector(ABC):
    @abstractmethod
    def test_connection(self) -> bool: ...

    @abstractmethod
    def list_tables(self) -> list[str]: ...

    @abstractmethod
    def fetch_schema(self, table: str) -> list[dict]: ...

    @abstractmethod
    def execute_query(self, sql: str) -> list[dict]: ...

    @abstractmethod
    def close(self): ...
