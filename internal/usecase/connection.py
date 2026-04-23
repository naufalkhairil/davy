from internal.repository.connection_repo import ConnectionRepository


class ConnectionUseCase:
    def __init__(self, repo: ConnectionRepository):
        self._repo = repo

    def add(self, name: str, conn_type: str, config: dict):
        self._repo.add(name, conn_type, config)

    def list(self) -> list[dict]:
        return self._repo.list()

    def delete(self, name: str):
        self._repo.delete(name)
