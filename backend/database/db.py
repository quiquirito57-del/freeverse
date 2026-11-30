"""SQLite access. One connection per call keeps things thread-safe under FastAPI."""
from __future__ import annotations
import sqlite3
from contextlib import contextmanager
from backend.core import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  path TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, level TEXT NOT NULL, message TEXT NOT NULL,
  created_at TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, status TEXT NOT NULL,
  progress REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS agent_tasks (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL,
  instructions TEXT NOT NULL, model TEXT NOT NULL, status TEXT NOT NULL,
  output TEXT NOT NULL DEFAULT '', error TEXT NOT NULL DEFAULT '',
  external_response TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
"""

@contextmanager
def connect():
    config.ensure_dirs()
    con = sqlite3.connect(config.db_path())
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    try:
        yield con
        con.commit()
    finally:
        con.close()

def init_db() -> None:
    with connect() as con:
        con.executescript(SCHEMA)
        columns = {row[1] for row in con.execute("PRAGMA table_info(projects)")}
        if "workspace_path" not in columns:
            con.execute("ALTER TABLE projects ADD COLUMN workspace_path TEXT NOT NULL DEFAULT ''")
        task_columns = {row[1] for row in con.execute("PRAGMA table_info(agent_tasks)")}
        if "external_response" not in task_columns:
            con.execute("ALTER TABLE agent_tasks ADD COLUMN external_response TEXT NOT NULL DEFAULT ''")
        con.execute("UPDATE agent_tasks SET status='waiting_handoff', error='The app restarted before this task finished. Resume it or create a handoff.' WHERE status='running'")
