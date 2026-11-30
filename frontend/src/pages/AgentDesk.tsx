import { type FormEvent, useCallback, useEffect, useState } from "react";
import { api, type AgentTask, type Project } from "../services/api";
import { Empty, ErrorBox, Header, Spinner } from "../components/ui";

type ProviderState = { provider: string; available: boolean; configured: boolean; automatic?: boolean; reason: string };

export default function AgentDesk({ notify }: { notify: (message: string, level?: "info" | "error") => void }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [models, setModels] = useState<{ name: string; size_bytes: number }[]>([]);
  const [providers, setProviders] = useState<ProviderState[]>([]);
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [title, setTitle] = useState(""); const [instructions, setInstructions] = useState("");
  const [model, setModel] = useState("browser-handoff");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const project = projects.find(p => p.id === projectId);

  const refreshTasks = useCallback(async () => {
    if (!projectId) { setTasks([]); return; }
    try { setTasks(await api.agentTasks(projectId)); } catch (e) { setError((e as Error).message); }
  }, [projectId]);

  useEffect(() => {
    Promise.all([api.projects(), api.aiModels(), api.aiProviders()]).then(([ps, ai, pv]) => {
      setProjects(ps); setProjectId(ps[0]?.id ?? ""); setModels(ai.models); setProviders(pv.providers);
      if (ai.models[0]) setModel(ai.models[0].name);
    }).catch(e => setError((e as Error).message)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void refreshTasks();
    const timer = window.setInterval(() => { void refreshTasks(); }, 2500);
    return () => window.clearInterval(timer);
  }, [refreshTasks]);

  const create = async (e: FormEvent) => {
    e.preventDefault(); if (!projectId) return;
    try {
      await api.createAgentTask(projectId, { title, instructions, model });
      setTitle(""); setInstructions(""); notify("Task added to the project queue"); await refreshTasks();
    } catch (e) { notify((e as Error).message, "error"); }
  };

  const start = async (task: AgentTask) => {
    try { await api.startAgentTask(task.id); notify(`Started “${task.title}”`); await refreshTasks(); }
    catch (e) { notify((e as Error).message, "error"); }
  };

  const copyHandoff = async (task: AgentTask) => {
    try {
      const { text } = await api.taskHandoff(task.id);
      if (!window.confirm("This handoff includes the project brief, task, and filtered text files. If you paste it into a browser AI, that service may receive the code. Continue?")) return;
      if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); notify("Handoff context copied. Paste it into an AI tab in Chrome."); }
      else { window.prompt("Copy this handoff context into an AI tab in Chrome", text); }
    } catch (e) { notify((e as Error).message, "error"); }
  };

  const saveResponse = async (task: AgentTask) => {
    try { await api.saveHandoffResponse(task.id, drafts[task.id] || ""); setDrafts(v => ({ ...v, [task.id]: "" })); notify("Other AI response saved for review"); await refreshTasks(); }
    catch (e) { notify((e as Error).message, "error"); }
  };

  const downloadOutput = (task: AgentTask) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([task.output], { type: "text/plain;charset=utf-8" }));
    a.download = `${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "task"}.patch.txt`;
    a.click(); URL.revokeObjectURL(a.href);
  };

  const applyOutput = async (task: AgentTask) => {
    if (!window.confirm(`Apply the reviewed patch for “${task.title}” to ${project?.workspace_path || project?.path}? A backup of changed files will be created first.`)) return;
    try {
      const result = await api.applyTask(task.id);
      notify(`Patch applied to ${result.files.length} file(s). Backup saved at ${result.backup}`);
      await refreshTasks();
    } catch (e) { notify((e as Error).message, "error"); }
  };

  const runQueued = async () => {
    const queued = tasks.filter(t => t.status === "queued" && t.model !== "browser-handoff");
    for (const task of queued) await start(task);
  };

  if (loading) return <Spinner />;
  if (error && projects.length === 0) return <ErrorBox message={error} />;
  const local = providers.find(p => p.provider === "ollama");
  const browser = providers.find(p => p.provider === "chrome_handoff");

  return <div>
    <Header title="Agent Desk" sub="Give AI workers a project and a task. Review the patch before you apply it." action={
      <button className="btn-primary" onClick={runQueued} disabled={!tasks.some(t => t.status === "queued" && t.model !== "browser-handoff")}>Run queued tasks</button>} />
    <div className="mb-5 grid gap-3 md:grid-cols-2">
      <div className="card p-4"><div className="mb-1 text-sm font-medium">Local worker · Ollama</div><div className={`text-xs ${local?.available ? "text-emerald-400" : "text-zinc-400"}`}>{local?.reason || "Checking local AI…"}</div>
        <div className="mt-2 text-xs text-zinc-500">{models.length ? `${models.length} local model(s) available. Up to two queued tasks can run at once.` : "Install/start Ollama and choose a model, or use manual browser handoff."}</div></div>
      <div className="card p-4"><div className="mb-1 text-sm font-medium">Chrome AI · context handoff</div><div className="text-xs text-zinc-400">{browser?.reason || "Copies project context for a browser AI."}</div>
        <div className="mt-2 text-xs text-zinc-500">A user-initiated handoff is used; this app does not read browser account credits or control AI websites.</div></div>
    </div>
    {error && <div className="mb-4"><ErrorBox message={error} /></div>}
    {projects.length === 0 ? <Empty title="Create a project first">Add a project in Projects and optionally point it at an existing software folder.</Empty> : <>
      <div className="card mb-5 p-4">
        <label className="mb-2 block text-xs text-zinc-400" htmlFor="agent-project">Project</label>
        <select id="agent-project" className="input" value={projectId} onChange={e => setProjectId(e.target.value)}>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        {project && <div className="mt-2 break-all text-xs text-zinc-500">AI reads text files from: {project.workspace_path || project.path}. Secret files, dependency folders, and symlinks are excluded. The original folder is referenced in place.</div>}
      </div>
      <form className="card mb-5 space-y-3 p-4" onSubmit={create}>
        <h2 className="text-sm font-medium">Add a task</h2>
        <input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title" maxLength={120} required />
        <textarea className="input" rows={4} value={instructions} onChange={e => setInstructions(e.target.value)} placeholder="Describe what to build, fix, or investigate. Include acceptance criteria." maxLength={5000} required />
        <div className="flex flex-wrap items-center gap-3"><label className="text-xs text-zinc-400" htmlFor="agent-model">Worker</label>
          <select id="agent-model" className="input max-w-sm" value={model} onChange={e => setModel(e.target.value)}>
            <option value="browser-handoff">Manual handoff to a browser AI</option>{models.map(m => <option key={m.name} value={m.name}>Ollama · {m.name}</option>)}
          </select><button className="btn-primary" disabled={!title.trim() || !instructions.trim()}>Add to queue</button>
        </div>
      </form>
      <section className="space-y-3"><h2 className="text-sm font-medium">Work queue · {tasks.length}</h2>
        {tasks.length === 0 ? <Empty title="No tasks yet">Add one task at a time. Independent local tasks can be started together; each returns a reviewable patch.</Empty> : tasks.map(task => <article key={task.id} className="card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-medium">{task.title}</h3><div className="mt-1 text-xs text-zinc-500">{task.model === "browser-handoff" ? "Browser handoff" : `Ollama · ${task.model}`} · {task.status.replaceAll("_", " ")}</div></div>
            <div className="flex flex-wrap gap-2">{["queued", "waiting_handoff", "failed"].includes(task.status) && task.model !== "browser-handoff" && <button className="btn-ghost" onClick={() => start(task)}>Start</button>}
              {<button className="btn-ghost" onClick={() => copyHandoff(task)}>Copy handoff</button>}{task.output && <button className="btn-ghost" onClick={() => downloadOutput(task)}>Download output</button>}{task.status === "needs_review" && <button className="btn-primary" onClick={() => applyOutput(task)}>Apply patch…</button>}</div></div>
          {task.error && <div className="mt-3 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-200">{task.error}</div>}
          {(task.status === "waiting_handoff" || task.model === "browser-handoff") && <div className="mt-3 space-y-2"><label className="block text-xs text-zinc-400">Paste the other AI’s response here to keep it with this task</label><textarea className="input" rows={4} value={drafts[task.id] || ""} onChange={e => setDrafts(v => ({ ...v, [task.id]: e.target.value }))} placeholder="Paste response or proposed diff" /><button className="btn-primary" disabled={!(drafts[task.id] || "").trim()} onClick={() => saveResponse(task)}>Save response for review</button></div>}
          {task.output && <details className="mt-3"><summary className="cursor-pointer text-xs text-zinc-300">Review AI output</summary><pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-ink-950 p-3 text-xs text-zinc-300">{task.output}</pre></details>}
          <details className="mt-3"><summary className="cursor-pointer text-xs text-zinc-500">Task instructions</summary><p className="mt-2 whitespace-pre-wrap text-xs text-zinc-400">{task.instructions}</p></details>
        </article>)}
      </section>
    </>}
    <p className="mt-5 text-xs text-zinc-500">Workers receive filtered text files and do not run commands. Applying a patch requires confirmation and a Git repository root; the app backs up changed files first. Browser handoffs may share code with the AI service you choose; cloud credits cannot be measured here, and browser handoffs are manual.</p>
  </div>;
}
