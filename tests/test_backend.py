import os, tempfile, pytest
from pathlib import Path

@pytest.fixture()
def client(monkeypatch):
    tmp = tempfile.mkdtemp()
    monkeypatch.setenv("FREEVERSE_HOME", tmp)
    monkeypatch.delenv("FREEVERSE_TOKEN", raising=False)
    from fastapi.testclient import TestClient
    from backend.main import create_app
    return TestClient(create_app()), Path(tmp)

def test_health(client):
    c, _ = client
    assert c.get("/api/health").json()["status"] == "ok"

def test_studio_page_is_served(client):
    c, _ = client
    page = c.get("/")
    assert page.status_code == 200
    assert "text/html" in page.headers["content-type"]
    assert "FREEVERSE" in page.text
    assert "Agent Desk" in page.text

def test_project_lifecycle(client):
    c, home = client
    p = c.post("/api/projects", json={"name": "My App", "kind": "buildzero"}).json()
    assert (home / "projects" / "my-app" / "project.json").exists()
    assert c.post("/api/projects", json={"name": "My App", "kind": "code"}).json()["slug"] == "my-app-2"
    assert len(c.get("/api/projects", params={"q": "My"}).json()) == 2
    (Path(p["path"]) / "src" / "a.txt").write_text("hi")
    d = c.post(f"/api/projects/{p['id']}/duplicate").json()
    assert (Path(d["path"]) / "src" / "a.txt").read_text() == "hi"
    b = c.post(f"/api/projects/{p['id']}/backup").json()
    assert Path(b["file"]).exists()
    assert c.delete(f"/api/projects/{p['id']}").status_code == 204
    assert not Path(p["path"]).exists()
    assert c.get(f"/api/projects/{p['id']}").status_code == 404

def test_invalid_kind_rejected(client):
    c, _ = client
    assert c.post("/api/projects", json={"name": "x", "kind": "nope"}).status_code == 422

def test_path_traversal_blocked(client):
    c, _ = client
    p = c.post("/api/projects", json={"name": "t", "kind": "code"}).json()
    assert c.get(f"/api/projects/{p['id']}/files", params={"path": "../../"}).status_code == 400
    assert c.get(f"/api/projects/{p['id']}/files", params={"path": "src"}).status_code == 200

def test_token_enforced(client, monkeypatch):
    c, _ = client
    monkeypatch.setenv("FREEVERSE_TOKEN", "secret")
    assert c.get("/api/health").status_code == 401
    assert c.get("/api/health", headers={"X-Freeverse-Token": "secret"}).status_code == 200

def test_system_and_ai_offline(client):
    c, _ = client
    s = c.get("/api/system").json()
    assert s["ram"]["total_gb"] > 0 and s["recommended_profile"] in ("light", "balanced", "performance")
    st = c.get("/api/ai/status").json()
    assert st["available"] in (True, False)

def test_settings_validation(client):
    c, _ = client
    assert c.put("/api/settings/profile", json={"value": "turbo"}).status_code == 422
    c.put("/api/settings/profile", json={"value": "light"})
    assert c.get("/api/settings").json()["profile"] == "light"

def test_pull_requires_confirmation(client):
    c, _ = client
    assert c.post("/api/ai/pull", json={"model": "x"}).status_code == 409
    assert c.post("/api/ai/pull", json={"model": "x", "confirm": True, "expected_size_gb": 99999}).status_code == 507

def test_fit_estimate(client):
    c, _ = client
    assert c.get("/api/ai/fit", params={"size_bytes": 10**15}).json()["compatible"] is False
    assert c.get("/api/ai/fit", params={"size_bytes": 10**6}).json()["compatible"] is True

def test_chat_unavailable_is_503(client):
    c, _ = client
    assert c.post("/api/ai/chat", json={"model": "m", "messages": [{"role": "user", "content": "hi"}]}).status_code == 503

def test_stream_parsing_with_fake_ollama(monkeypatch):
    import asyncio, json, httpx
    from backend.ai import provider
    lines = [json.dumps({"message": {"content": "Hel"}}), json.dumps({"message": {"content": "lo"}}), json.dumps({"done": True})]
    handler = lambda req: httpx.Response(200, content="\n".join(lines))
    real = httpx.AsyncClient
    monkeypatch.setattr(provider.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    async def run():
        return [t async for t in provider.OllamaProvider("http://x").chat_stream("m", [])]
    assert "".join(asyncio.run(run())) == "Hello"
