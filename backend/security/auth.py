"""Session-token guard. The desktop shell generates a random token at launch and
passes it to both the backend (env) and the frontend; requests without it are refused."""
from __future__ import annotations
import hmac, os
from fastapi import Header, HTTPException

def require_token(x_freeverse_token: str | None = Header(default=None)) -> None:
    expected = os.environ.get("FREEVERSE_TOKEN")
    if not expected:
        return  # dev mode: loopback-only, no token configured
    if not x_freeverse_token or not hmac.compare_digest(x_freeverse_token, expected):
        raise HTTPException(status_code=401, detail="invalid session token")
