# FREEVERSE STUDIO — Architecture

Local-first desktop suite. No cloud, accounts, telemetry or paid APIs.

```
Tauri 2 shell (Rust)  --spawns-->  FastAPI backend (Python, 127.0.0.1:8787)
React + TS + Tailwind UI --HTTP/JSON--> routes -> services -> SQLite (freeverse.db)
                                                     |         Projects on disk (kept separate)
                                                     +-> Ollama task workers (max 2 concurrent)
                                                          -> reviewable patch output
                                                          -> manual browser AI handoff packet
```

## Layout
- `frontend/` React UI (pages, components, `services/api.ts` typed client, `lib/nav.ts` navigation model)
- `backend/` api routes, core (config, hardware), database (SQLite), projects (lifecycle), ai (provider interface), security (path safety, session token), integrations (reserved)
- `desktop/src-tauri/` Tauri shell (untested scaffold)
- `tests/` pytest suite

## Data locations
`%LOCALAPPDATA%\FreeverseStudio` (override with `FREEVERSE_HOME`): `freeverse.db`, `projects/`, `backups/`, `models/`.

## Security decisions
- Backend binds only to 127.0.0.1; CORS limited to localhost/Tauri origins.
- Optional per-session token (`FREEVERSE_TOKEN` -> `X-Freeverse-Token`), constant-time compared.
- All project file access goes through `safe_join`; delete refuses paths outside the projects dir.
- Pydantic length limits on input; project kinds are an allow-list.
- Planned (Milestone 3): the AI agent never runs commands without explicit approval and is confined to the project workspace.

## Provider model
`ModelProvider` (status, list_models, chat_stream) is the common interface; `OllamaProvider` handles local inference. Agent tasks read a capped set of text files from the selected project folder, exclude common secret/dependency paths, and save model output in the task record. Workers do not run commands. A patch can be applied only after a separate confirmation, only to the selected Git repository root, and only after `git apply --check`; changed originals are backed up first. The Agent Desk can copy a context packet for a user-selected browser AI and save the returned answer for review.

## Technical risks
1. Local LLM quality on CPU-only machines is limited; code generation needs capable models, so profiles and clear warnings are needed.
2. Bundling Python, ComfyUI, Whisper, Piper and FFmpeg in a Windows installer is large and fiddly (embedded Python, licences).
3. Every model has its own licence; the Model Manager must display and respect it.
4. A timeline video editor and a 3D scene editor are each large products; scope carefully.
5. Tauri builds need Rust, MSVC build tools and WebView2 on Windows.
6. Browser AI websites do not share a standard API for account credits or task execution. Browser handoff is manual until a supported provider API or user-installed extension is added.
