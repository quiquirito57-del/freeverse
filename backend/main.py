from __future__ import annotations
import json
import os
from pathlib import Path

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from backend.api.routes import router
from backend.core import config
from backend.database.db import init_db

_STUDIO_HTML = Path(__file__).resolve().parent / "static" / "index.html"

def create_app() -> FastAPI:
    init_db()
    app = FastAPI(title="Freeverse Studio backend", version=config.APP_VERSION)
    app.add_middleware(CORSMiddleware, allow_origin_regex=r"^(http://(127\.0\.0\.1|localhost)(:\d+)?|tauri://localhost|http://tauri\.localhost)$",
                       allow_methods=["*"], allow_headers=["*"])
    app.include_router(router)

    @app.get("/", include_in_schema=False)
    def studio_ui():
        html = _STUDIO_HTML.read_text(encoding="utf-8")
        token = json.dumps(os.environ.get("FREEVERSE_TOKEN") or "")
        return HTMLResponse(html.replace("%%FREEVERSE_TOKEN%%", token, 1))

    return app

app = create_app()

if __name__ == "__main__":
    print(f"Freeverse Studio: http://{config.HOST}:{config.PORT}", flush=True)
    uvicorn.run("backend.main:app", host=config.HOST, port=config.PORT)
