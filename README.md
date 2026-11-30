# FREEVERSE STUDIO
*Create Anything. Build Everything.* A free, local-first AI creative and app-building studio for Windows.
**Early foundation with Agent Desk. See docs/PROGRESS.md for what works and what remains planned.**

Agent Desk can register an existing code folder, queue software tasks, run up to two local Ollama workers at once, prepare a manual context handoff for a browser AI, and apply a reviewed unified diff to a Git repository after confirmation. It does not execute project commands or read cloud AI credit balances.
See [docs/AGENT_DESK.md](docs/AGENT_DESK.md) for setup and use.

## Run (development)
    pip install -r requirements.txt
    python -m backend.main                       # backend on 127.0.0.1:8787
    cd frontend && npm install && npm run dev    # UI on http://127.0.0.1:1420
    python -m pytest tests                       # backend tests

Desktop shell (needs Rust, MSVC build tools, WebView2): `cd desktop/src-tauri && cargo tauri dev` (untested scaffold).
Optional tools: Ollama, FFmpeg, Git, Blender. The app detects them and works without them.

## Dependencies
FastAPI, Pydantic, Uvicorn, psutil, httpx; React, Vite, Tailwind, lucide-react; Tauri. All permissively licensed. Project licence: to be chosen by you.
