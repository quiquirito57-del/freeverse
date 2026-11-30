"""Path-safety helpers: guard against traversal and symlink escapes."""
from __future__ import annotations
import re
from pathlib import Path

class UnsafePathError(ValueError):
    pass

_SLUG_RE = re.compile(r"[^a-z0-9]+")

def slugify(name: str) -> str:
    s = _SLUG_RE.sub("-", name.lower()).strip("-")
    return s[:48] or "project"

def safe_join(root: Path, relative: str) -> Path:
    """Resolve `relative` under `root`; raise if it escapes the root."""
    if "\x00" in relative:
        raise UnsafePathError("null byte in path")
    root_r = root.resolve()
    target = (root_r / relative).resolve()
    if target != root_r and root_r not in target.parents:
        raise UnsafePathError(f"path escapes workspace: {relative!r}")
    return target
