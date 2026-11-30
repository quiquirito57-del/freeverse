import { api } from "../services/api";
import { useAsync } from "../components/useAsync";
import { Empty, ErrorBox, Header, Meter, Spinner } from "../components/ui";
import { NAV, type PageId } from "../lib/nav";

export default function Home({ go, openNew }: { go: (p: PageId) => void; openNew: () => void }) {
  const sys = useAsync(api.system, [], 3000);
  const projects = useAsync(() => api.projects(), []);
  const ai = useAsync(api.aiModels, [], 10000);
  const s = sys.data;
  return <div>
    <Header title="Welcome to FREEVERSE STUDIO" sub="Create Anything. Build Everything." action={<button className="btn-primary" onClick={openNew}>New project</button>} />
    <div className="grid grid-cols-3 gap-4">
      <section className="card col-span-2 p-5">
        <h2 className="mb-3 text-sm font-medium text-zinc-300">Recent projects</h2>
        {projects.loading ? <Spinner /> : projects.error ? <ErrorBox message={projects.error} onRetry={projects.reload} /> :
          projects.data!.length === 0 ? <Empty title="No projects yet">Create your first project to get started. Everything is stored locally.</Empty> :
          <ul className="divide-y divide-ink-700">{projects.data!.slice(0, 5).map(p => <li key={p.id} className="flex justify-between py-2 text-sm">
            <span>{p.name}</span><span className="text-zinc-500">{p.kind} · {p.updated_at.slice(0, 10)}</span></li>)}</ul>}
      </section>
      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-zinc-300">System</h2>
        {sys.error ? <ErrorBox message={sys.error} onRetry={sys.reload} /> : !s ? <Spinner /> : <div className="space-y-3">
          <Meter label="CPU" value={s.cpu.usage_percent} detail={`${s.cpu.usage_percent}% · ${s.cpu.cores_logical} cores`} />
          <Meter label="RAM" value={s.ram.used_percent} detail={`${s.ram.available_gb} / ${s.ram.total_gb} GB free`} />
          <Meter label="Disk" value={100 - (s.disk.free_gb / s.disk.total_gb) * 100} detail={`${s.disk.free_gb} GB free`} />
          <div className="text-xs text-zinc-400">GPU: {s.gpus.length ? s.gpus.map(g => `${g.name} (${g.vram_mb} MB)`).join(", ") : "none detected — CPU mode"}</div>
          <div className="text-xs text-zinc-400">Suggested profile: <span className="text-zinc-200">{s.recommended_profile}</span></div></div>}
      </section>
      <section className="card col-span-3 grid grid-cols-6 gap-3 p-5">
        {NAV.filter(n => n.milestone && n.id !== "assets").map(n => <button key={n.id} onClick={() => go(n.id)}
          className="flex flex-col items-center gap-2 rounded-lg bg-ink-800 p-4 text-sm transition-colors hover:bg-ink-700">
          <n.icon className="h-5 w-5 text-zinc-400" />{n.label}<span className="text-[10px] text-zinc-500">Milestone {n.milestone}</span></button>)}
      </section>
      <section className="card p-5"><h2 className="mb-2 text-sm font-medium text-zinc-300">Local AI</h2>
        {ai.data?.available ? <div className="text-sm">{ai.data.models.length} model(s) installed in Ollama</div> :
          <div className="text-sm text-zinc-400">{ai.data?.reason ?? "Checking…"}</div>}</section>
      <section className="card p-5"><h2 className="mb-2 text-sm font-medium text-zinc-300">Background tasks</h2><div className="text-sm text-zinc-500">No tasks running.</div></section>
      <section className="card p-5"><h2 className="mb-2 text-sm font-medium text-zinc-300">Health</h2>
        <div className="text-sm">{sys.error ? <span className="text-red-400">Backend unreachable</span> : <span className="text-emerald-400">Backend online</span>}</div></section>
    </div></div>;
}
