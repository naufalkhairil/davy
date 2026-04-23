from abc import ABC, abstractmethod


class BaseConnector(ABC):
    @abstractmethod
    def fetch_snapshot(self, table: str, partition_col: str, pk_col: str,
                       amount_col: str, date: str) -> dict:
        """Return a dict of metric_name -> value for the given table/date."""
