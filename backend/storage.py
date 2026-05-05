import json
import os
from cryptography.fernet import Fernet

KEY_FILE = os.environ.get("DAVY_KEY_FILE", ".davy.key")
CONN_FILE = os.environ.get("DAVY_CONN_FILE", ".davy_connections.json")


def _get_fernet() -> Fernet:
    if not os.path.exists(KEY_FILE):
        key = Fernet.generate_key()
        with open(KEY_FILE, "wb") as f:
            f.write(key)
    with open(KEY_FILE, "rb") as f:
        return Fernet(f.read())


def load_connections() -> list[dict]:
    if not os.path.exists(CONN_FILE):
        return []
    f = _get_fernet()
    with open(CONN_FILE, "rb") as file:
        return json.loads(f.decrypt(file.read()))


def save_connections(connections: list[dict]):
    f = _get_fernet()
    with open(CONN_FILE, "wb") as file:
        file.write(f.encrypt(json.dumps(connections).encode()))
