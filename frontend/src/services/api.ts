// Typed client for the local FastAPI backend (loopback only).
const BASE = (import.meta.env.VITE_BACKEND_URL as string | undefined) ?? "http://127.0.0.1:8787";
const TOKEN = import.meta.env.VITE_SESSION_TOKEN as string | undefined;

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, { ...init, headers: { "Content-Type": "application/json",
      ...(TOKEN ? { "X-Freeverse-Token": TOKEN } : {}), ...init.headers } });
  } catch { throw new ApiError(0, "Cannot reach the local backend. Is it running on 127.0.0.1:8787?"); }
  if (!res.ok) { const b = await res.json().catch(() => ({})); throw new ApiError(res.status, b.detail ?? res.statusText); }
  return res.status === 204 ? (undefined as T) : res.json();
}

export type Kind = "buildzero" | "image" | "3d" | "audio" | "video" | "code";
export interface Project { id: string; name: string; slug: string; kind: Kind; description: string; path: string; workspace_path?: string; created_at: string; updated_at: string; }
export interface AgentTask { id: string; project_id: string; title: string; instructions: string; model: string; status: string; output: string; error: string; external_response: string; created_at: string; updated_at: string; }
export interface System {
  os: string; cpu: { name: string; cores_logical: number; usage_percent: number };
  ram: { total_gb: number; used_percent: number; available_gb: number };
  gpus: { name: string; vram_mb: number }[]; gpu_acceleration: boolean;
  disk: { free_gb: number; total_gb: number }; recommended_profile: string; tools: Record<string, boolean>;
}
export interface AiModels { available: boolean; models: { name: string; size_bytes: number }[]; reason?: string }

const realApi = {
  health: () => req<{ status: string; version: string }>("/api/health"),
  system: () => req<System>("/api/system"),
  aiModels: () => req<AiModels>("/api/ai/models"),
  aiProviders: () => req<{ providers: { provider: string; available: boolean; configured: boolean; automatic?: boolean; reason: string }[] }>("/api/ai/providers"),
  projects: (q?: string) => req<Project[]>("/api/projects" + (q ? `?q=${encodeURIComponent(q)}` : "")),
  createProject: (b: { name: string; kind: Kind; description?: string; workspace_path?: string }) => req<Project>("/api/projects", { method: "POST", body: JSON.stringify(b) }),
  agentTasks: (id: string) => req<AgentTask[]>(`/api/projects/${id}/tasks`),
  createAgentTask: (id: string, b: { title: string; instructions: string; model: string }) => req<AgentTask>(`/api/projects/${id}/tasks`, { method: "POST", body: JSON.stringify(b) }),
  startAgentTask: (id: string) => req<AgentTask>(`/api/tasks/${id}/start`, { method: "POST" }),
  taskHandoff: (id: string) => req<{ text: string }>(`/api/tasks/${id}/handoff`),
  saveHandoffResponse: (id: string, response: string) => req<AgentTask>(`/api/tasks/${id}/handoff-response`, { method: "POST", body: JSON.stringify({ response }) }),
  applyTask: (id: string) => req<{ task: AgentTask; backup: string; files: string[] }>(`/api/tasks/${id}/apply`, { method: "POST", body: JSON.stringify({ confirm: true }) }),
  removeAgentTask: (id: string) => req<void>(`/api/tasks/${id}`, { method: "DELETE" }),
  duplicate: (id: string) => req<Project>(`/api/projects/${id}/duplicate`, { method: "POST" }),
  backup: (id: string) => req<{ file: string; size: number }>(`/api/projects/${id}/backup`, { method: "POST" }),
  remove: (id: string) => req<void>(`/api/projects/${id}`, { method: "DELETE" }),
  settings: () => req<Record<string, string>>("/api/settings"),
  setSetting: (k: string, value: string) => req(`/api/settings/${k}`, { method: "PUT", body: JSON.stringify({ value }) }),
};

// ---- Browser preview mode (VITE_DEMO): in-memory stand-in for the backend. -------------
export const DEMO = import.meta.env.VITE_DEMO === "1";
let store: Project[] = []; const settings: Record<string, string> = {};
const delay = <T,>(v: T) => new Promise<T>(r => setTimeout(() => r(v), 60));
const now = () => new Date().toISOString().slice(0, 19) + "+00:00";
const mk = (name: string, kind: Kind, description = "", workspace_path = ""): Project => { const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
  let s = slug, n = 2; while (store.some(p => p.slug === s)) s = `${slug}-${n++}`;
  return { id: crypto.randomUUID().replace(/-/g, ""), name, slug: s, kind, description, path: `(preview)/projects/${s}`, workspace_path, created_at: now(), updated_at: now() }; };
const nav = navigator as Navigator & { deviceMemory?: number };
const demoApi: typeof realApi = {
  health: () => delay({ status: "ok", version: "0.1.0-preview" }),
  system: () => delay({ os: "Browser preview", cpu: { name: "browser", cores_logical: nav.hardwareConcurrency || 4, usage_percent: Math.round(8 + Math.random() * 20) },
    ram: { total_gb: nav.deviceMemory || 8, used_percent: Math.round(35 + Math.random() * 10), available_gb: (nav.deviceMemory || 8) * 0.6 },
    gpus: [], gpu_acceleration: false, disk: { free_gb: 120, total_gb: 500 }, recommended_profile: (nav.deviceMemory || 8) >= 12 ? "balanced" : "light",
    tools: { ffmpeg: false, git: false, node: false, python3: false, blender: false, ollama: false } }),
  aiModels: () => delay({ available: false, models: [], reason: "Preview mode: no local backend. Run the real app to detect Ollama." }),
  aiProviders: () => delay({ providers: [{ provider: "ollama", available: false, configured: false, reason: "Preview mode has no local AI connection." }, { provider: "chrome_handoff", available: true, configured: true, automatic: false, reason: "Manual packet handoff only." }] }),
  projects: (q?: string) => delay(store.filter(p => !q || (p.name + p.description).toLowerCase().includes(q.toLowerCase()))),
  createProject: async b => { if (!b.name.trim()) throw new ApiError(422, "name required"); const p = mk(b.name.trim(), b.kind, b.description, b.workspace_path); store = [p, ...store]; return delay(p); },
  agentTasks: async () => { throw new ApiError(503, "Agent Desk needs the local backend. Start it with python -m backend.main."); },
  createAgentTask: async () => { throw new ApiError(503, "Agent Desk needs the local backend. Start it with python -m backend.main."); },
  startAgentTask: async () => { throw new ApiError(503, "Agent Desk needs the local backend. Start it with python -m backend.main."); },
  taskHandoff: async () => { throw new ApiError(503, "Agent Desk needs the local backend. Start it with python -m backend.main."); },
  saveHandoffResponse: async () => { throw new ApiError(503, "Agent Desk needs the local backend. Start it with python -m backend.main."); },
  applyTask: async () => { throw new ApiError(503, "Agent Desk needs the local backend. Start it with python -m backend.main."); },
  removeAgentTask: async () => { throw new ApiError(503, "Agent Desk needs the local backend. Start it with python -m backend.main."); },
  duplicate: async id => { const s = store.find(p => p.id === id); if (!s) throw new ApiError(404, "project not found"); const p = mk(`${s.name} copy`, s.kind, s.description); store = [p, ...store]; return delay(p); },
  backup: async id => { if (!store.some(p => p.id === id)) throw new ApiError(404, "project not found"); return delay({ file: "(preview) backup not written to disk", size: 0 }); },
  remove: async id => { store = store.filter(p => p.id !== id); return delay(undefined as void); },
  settings: () => delay({ ...settings }),
  setSetting: async (k: string, v: string) => { settings[k] = v; return delay({ [k]: v }); },
};
export const api = DEMO ? demoApi : realApi;
