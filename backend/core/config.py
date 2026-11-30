"""Runtime configuration. Everything is local; the server binds to loopback only."""
from __future__ import annotations
import os
from pathlib import Path

HOST = "127.0.0.1"  # never exposed to the network
PORT = int(os.environ.get("FREEVERSE_PORT", "8787"))
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
APP_VERSION = "0.1.0"

def home_dir() -> Path:
    env = os.environ.get("FREEVERSE_HOME")
    if env:
        return Path(env)
    base = os.environ.get("LOCALAPPDATA") or str(Path.home() / ".local" / "share")
    return Path(base) / "FreeverseStudio"

def db_path() -> Path:
    return home_dir() / "freeverse.db"  # database kept apart from project files

def projects_dir() -> Path:
    return home_dir() / "projects"

def backups_dir() -> Path:
    return home_dir() / "backups"

def models_dir() -> Path:
    return home_dir() / "models"

def ensure_dirs() -> None:
    for p in (home_dir(), projects_dir(), backups_dir(), models_dir()):
        p.mkdir(parents=True, exist_ok=True)
