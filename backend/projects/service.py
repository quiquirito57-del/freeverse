"""Project lifecycle shared by every workspace."""
from __future__ import annotations
import json, shutil, uuid, zipfile
from datetime import datetime, timezone
from pathlib import Path
from backend.core import config
from backend.database.db import connect
from backend.security.paths import slugify, safe_join

KINDS = ("buildzero", "image", "3d", "audio", "video", "code")
SUBDIRS = ("src", "assets", "exports")

def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")

def _row(r) -> dict:
    return dict(r)

def _unique_slug(con, base: str) -> str:
    slug, n = base, 2
    while con.execute("SELECT 1 FROM projects WHERE slug=?", (slug,)).fetchone():
        slug, n = f"{base}-{n}", n + 1
    return slug

def create(name: str, kind: str, description: str = "", workspace_path: str = "") -> dict:
    if kind not in KINDS:
        raise ValueError(f"unknown project kind: {kind}")
    name = name.strip()
    if not name:
        raise ValueError("name required")
    workspace = ""
    if workspace_path.strip():
        candidate = Path(workspace_path).expanduser().resolve()
        if not candidate.exists() or not candidate.is_dir():
            raise ValueError("project folder must be an existing directory")
        workspace = str(candidate)
    with connect() as con:
        slug = _unique_slug(con, slugify(name))
        path = config.projects_dir() / slug
        path.mkdir(parents=True, exist_ok=False)
        for d in SUBDIRS:
            (path / d).mkdir()
        pid, now = uuid.uuid4().hex, _now()
        (path / "project.json").write_text(json.dumps(
            {"id": pid, "name": name, "kind": kind, "description": description, "created_at": now}, indent=2))
        con.execute("INSERT INTO projects (id,name,slug,kind,description,path,created_at,updated_at,workspace_path) VALUES (?,?,?,?,?,?,?,?,?)",
                    (pid, name, slug, kind, description, str(path), now, now, workspace))
        return _row(con.execute("SELECT * FROM projects WHERE id=?", (pid,)).fetchone())

def list_projects(query: str | None = None, kind: str | None = None) -> list[dict]:
    sql, args = "SELECT * FROM projects WHERE 1=1", []
    if query:
        sql += " AND (name LIKE ? OR description LIKE ?)"
        args += [f"%{query}%"] * 2
    if kind:
        sql += " AND kind=?"; args.append(kind)
    with connect() as con:
        return [_row(r) for r in con.execute(sql + " ORDER BY updated_at DESC", args)]

def get(pid: str) -> dict | None:
    with connect() as con:
        r = con.execute("SELECT * FROM projects WHERE id=?", (pid,)).fetchone()
        return _row(r) if r else None

def update(pid: str, name: str | None = None, description: str | None = None) -> dict | None:
    with connect() as con:
        r = con.execute("SELECT * FROM projects WHERE id=?", (pid,)).fetchone()
        if not r:
            return None
        con.execute("UPDATE projects SET name=?, description=?, updated_at=? WHERE id=?",
                    ((name or r["name"]).strip(), r["description"] if description is None else description, _now(), pid))
        return _row(con.execute("SELECT * FROM projects WHERE id=?", (pid,)).fetchone())

def duplicate(pid: str) -> dict | None:
    src = get(pid)
    if not src:
        return None
    new = create(f"{src['name']} copy", src["kind"], src["description"])
    dest = Path(new["path"])
    for d in SUBDIRS:
        shutil.rmtree(dest / d)
        shutil.copytree(Path(src["path"]) / d, dest / d)
    return new

def delete(pid: str) -> bool:
    p = get(pid)
    if not p:
        return False
    root = config.projects_dir().resolve()
    target = Path(p["path"]).resolve()
    if root not in target.parents:  # never delete outside the projects dir
        raise ValueError("refusing to delete path outside projects directory")
    shutil.rmtree(target, ignore_errors=True)
    with connect() as con:
        con.execute("DELETE FROM projects WHERE id=?", (pid,))
    return True

def backup(pid: str) -> dict | None:
    p = get(pid)
    if not p:
        return None
    config.ensure_dirs()
    out = config.backups_dir() / f"{p['slug']}-{datetime.now().strftime('%Y%m%d-%H%M%S')}.zip"
    root = Path(p["path"])
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in root.rglob("*"):
            if f.is_file():
                z.write(f, f.relative_to(root))
    return {"file": str(out), "size": out.stat().st_size}

def list_files(pid: str, rel: str = "") -> list[dict] | None:
    p = get(pid)
    if not p:
        return None
    target = safe_join(Path(p["path"]), rel)
    if not target.is_dir():
        raise ValueError("not a directory")
    return [{"name": c.name, "is_dir": c.is_dir(), "size": c.stat().st_size if c.is_file() else 0}
            for c in sorted(target.iterdir(), key=lambda c: (c.is_file(), c.name.lower()))]
