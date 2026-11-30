from __future__ import annotations
import subprocess
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from backend.core import config, hardware
from backend.ai.provider import OllamaProvider, fits_hardware
from backend.ai import tasks as agent_tasks
from backend.database.db import connect
from backend.projects import service
from backend.security.auth import require_token
from backend.security.paths import UnsafePathError

router = APIRouter(prefix="/api", dependencies=[Depends(require_token)])
ollama = OllamaProvider()

class ProjectIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    kind: str
    description: str = Field(default="", max_length=500)
    workspace_path: str = Field(default="", max_length=1000)

class ProjectPatch(BaseModel):
    name: str | None = Field(default=None, max_length=80)
    description: str | None = Field(default=None, max_length=500)

class SettingIn(BaseModel):
    value: str = Field(max_length=2000)

@router.get("/health")
def health():
    return {"status": "ok", "version": config.APP_VERSION}

@router.get("/system")
def system():
    return hardware.snapshot()

@router.get("/ai/status")
async def ai_status():
    return await ollama.status()

@router.get("/ai/models")
async def ai_models():
    st = await ollama.status()
    if not st["available"]:
        return {"available": False, "models": [], "reason": st["reason"]}
    return {"available": True, "models": await ollama.list_models()}

@router.get("/ai/providers")
async def ai_providers():
    local = await ollama.status()
    return {"providers": [local, {"provider": "chrome_handoff", "available": True,
            "configured": True, "automatic": False,
            "reason": "Creates a context packet to paste into an AI tab in Chrome."}]}

@router.get("/projects")
def projects(q: str | None = None, kind: str | None = None):
    return service.list_projects(q, kind)

@router.post("/projects", status_code=201)
def create_project(body: ProjectIn):
    try:
        return service.create(body.name, body.kind, body.description, body.workspace_path)
    except ValueError as e:
        raise HTTPException(422, str(e))

@router.get("/projects/{pid}")
def project(pid: str):
    p = service.get(pid)
    if not p: raise HTTPException(404, "project not found")
    return p

@router.patch("/projects/{pid}")
def patch_project(pid: str, body: ProjectPatch):
    p = service.update(pid, body.name, body.description)
    if not p: raise HTTPException(404, "project not found")
    return p

@router.post("/projects/{pid}/duplicate", status_code=201)
def duplicate(pid: str):
    p = service.duplicate(pid)
    if not p: raise HTTPException(404, "project not found")
    return p

@router.post("/projects/{pid}/backup")
def backup(pid: str):
    b = service.backup(pid)
    if not b: raise HTTPException(404, "project not found")
    return b

@router.delete("/projects/{pid}", status_code=204)
def delete(pid: str):
    if not service.delete(pid): raise HTTPException(404, "project not found")

@router.get("/projects/{pid}/files")
def files(pid: str, path: str = ""):
    try:
        r = service.list_files(pid, path)
    except UnsafePathError as e:
        raise HTTPException(400, str(e))
    except ValueError as e:
        raise HTTPException(422, str(e))
    if r is None: raise HTTPException(404, "project not found")
    return r

@router.get("/settings")
def get_settings():
    with connect() as con:
        return {r["key"]: r["value"] for r in con.execute("SELECT * FROM settings")}

@router.put("/settings/{key}")
def put_setting(key: str, body: SettingIn):
    if key == "profile" and body.value not in ("light", "balanced", "performance"):
        raise HTTPException(422, "profile must be light, balanced or performance")
    with connect() as con:
        con.execute("INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                    (key, body.value))
    return {key: body.value}


class ChatIn(BaseModel):
    model: str = Field(min_length=1, max_length=200)
    messages: list[dict] = Field(min_length=1, max_length=200)

@router.get("/ai/models/{name:path}/capabilities")
async def model_caps(name: str):
    return {"model": name, "capabilities": await ollama.capabilities(name)}

@router.get("/ai/fit")
def ai_fit(size_bytes: int):
    return fits_hardware(size_bytes, hardware.snapshot()["ram"]["available_gb"])

@router.post("/ai/chat")
async def ai_chat(body: ChatIn):
    """Server-sent events: `data: {"token": ...}` then `data: {"done": true}`."""
    import json
    st = await ollama.status()
    if not st["available"]:
        raise HTTPException(503, st["reason"])
    async def gen():
        try:
            async for tok in ollama.chat_stream(body.model, body.messages):
                yield f"data: {json.dumps({'token': tok})}\n\n"
            yield 'data: {"done": true}\n\n'
        except LookupError as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': f'model error: {e}'})}\n\n"
    return StreamingResponse(gen(), media_type="text/event-stream")

class PullIn(BaseModel):
    model: str = Field(min_length=1, max_length=200)
    confirm: bool = False
    expected_size_gb: float | None = None

@router.post("/ai/pull")
async def ai_pull(body: PullIn):
    """Downloads only on explicit consent; checks free disk first."""
    import shutil
    free = shutil.disk_usage(config.home_dir()).free / 1024**3
    if body.expected_size_gb and body.expected_size_gb * 1.1 > free:
        raise HTTPException(507, f"Not enough disk space: need ~{body.expected_size_gb} GB, {free:.1f} GB free")
    if not body.confirm:
        raise HTTPException(409, "Download requires explicit confirmation (confirm=true)")
    st = await ollama.status()
    if not st["available"]:
        raise HTTPException(503, st["reason"])
    return {"status": "use `ollama pull` stream", "note": "Streaming pull progress is not implemented yet"}

class AgentTaskIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    instructions: str = Field(min_length=1, max_length=5000)
    model: str = Field(min_length=1, max_length=200)

class AgentResponseIn(BaseModel):
    response: str = Field(min_length=1, max_length=50000)

class ApplyIn(BaseModel):
    confirm: bool = False

@router.get("/projects/{pid}/tasks")
def list_agent_tasks(pid: str):
    if not service.get(pid): raise HTTPException(404, "project not found")
    return agent_tasks.list_for_project(pid)

@router.post("/projects/{pid}/tasks", status_code=201)
def create_agent_task(pid: str, body: AgentTaskIn):
    try:
        return agent_tasks.create(pid, body.title, body.instructions, body.model)
    except LookupError as e:
        raise HTTPException(404, str(e))
    except ValueError as e:
        raise HTTPException(422, str(e))

@router.post("/tasks/{task_id}/start")
async def start_agent_task(task_id: str):
    try:
        return agent_tasks.start(task_id)
    except LookupError as e:
        raise HTTPException(404, str(e))
    except ValueError as e:
        raise HTTPException(409, str(e))

@router.get("/tasks/{task_id}/handoff")
def task_handoff(task_id: str):
    try:
        return {"text": agent_tasks.handoff(task_id)}
    except LookupError as e:
        raise HTTPException(404, str(e))
    except ValueError as e:
        raise HTTPException(422, str(e))

@router.post("/tasks/{task_id}/handoff-response")
def save_task_handoff_response(task_id: str, body: AgentResponseIn):
    try:
        result = agent_tasks.save_handoff_response(task_id, body.response)
    except ValueError as e:
        raise HTTPException(422, str(e))
    if not result: raise HTTPException(404, "task not found")
    return result

@router.post("/tasks/{task_id}/apply")
def apply_agent_task(task_id: str, body: ApplyIn):
    if not body.confirm:
        raise HTTPException(409, "Applying code changes requires confirm=true")
    try:
        return agent_tasks.apply_reviewed_patch(task_id)
    except LookupError as e:
        raise HTTPException(404, str(e))
    except ValueError as e:
        raise HTTPException(422, str(e))
    except (OSError, subprocess.SubprocessError) as e:
        raise HTTPException(503, f"Could not apply patch: {e}")

@router.delete("/tasks/{task_id}", status_code=204)
def delete_agent_task(task_id: str):
    if not agent_tasks.delete(task_id): raise HTTPException(404, "task not found")
