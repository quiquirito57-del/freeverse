import { useState } from "react";
import { Copy, Archive, Trash2, Search } from "lucide-react";
import { api, type Kind } from "../services/api";
import { useAsync } from "../components/useAsync";
import { Empty, ErrorBox, Header, Spinner } from "../components/ui";

export const KINDS: Kind[] = ["buildzero", "image", "3d", "audio", "video", "code"];

export function NewProjectDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (m: string) => void }) {
  const [name, setName] = useState(""); const [kind, setKind] = useState<Kind>("buildzero"); const [desc, setDesc] = useState(""); const [folder, setFolder] = useState("");
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const submit = async () => { setBusy(true); try { const p = await api.createProject({ name, kind, description: desc, workspace_path: folder }); onCreated(`Created “${p.name}”`); onClose(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/60" onClick={onClose}>
    <div className="card w-[420px] space-y-3 p-5" onClick={e => e.stopPropagation()} role="dialog" aria-label="New project">
      <h2 className="font-medium">New project</h2>
      <input autoFocus className="input" placeholder="Project name" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && name && submit()} />
      <select className="input" value={kind} onChange={e => setKind(e.target.value as Kind)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select>
      <textarea className="input" rows={3} placeholder="Description (optional)" value={desc} onChange={e => setDesc(e.target.value)} />
      <div><label className="text-xs text-zinc-400">Existing software folder (optional)</label><input className="input mt-1" placeholder="C:\\Users\\you\\Projects\\my-app" value={folder} onChange={e => setFolder(e.target.value)} />
        <p className="mt-1 text-[11px] text-zinc-500">The AI reads text files from this folder. It only suggests a patch; it does not edit your files.</p></div>
      {err && <ErrorBox message={err} />}
      <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={!name.trim() || busy} onClick={submit}>Create</button></div></div></div>;
}

export default function Projects({ notify, refreshKey }: { notify: (m: string, level?: "info" | "error") => void; refreshKey: number }) {
  const [q, setQ] = useState("");
  const { data, error, loading, reload } = useAsync(() => api.projects(q), [q, refreshKey]);
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); notify(ok); reload(); } catch (e) { notify((e as Error).message, "error"); } };
  return <div>
    <Header title="Projects" sub="All workspaces share one project system. Files live in your local projects folder." />
    <div className="relative mb-4"><Search className="absolute left-3 top-2 h-4 w-4 text-zinc-500" />
      <input className="input pl-9" placeholder="Search projects" value={q} onChange={e => setQ(e.target.value)} aria-label="Search projects" /></div>
    {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : data!.length === 0 ?
      <Empty title={q ? "No matches" : "No projects yet"}>{q ? "Try a different search." : "Use “New project” (Ctrl+N) to create one."}</Empty> :
      <div className="card divide-y divide-ink-700">{data!.map(p => <div key={p.id} className="flex items-center justify-between p-4">
        <div><div className="font-medium">{p.name}</div><div className="text-xs text-zinc-500">{p.kind} · {p.workspace_path || p.path}</div></div>
        <div className="flex gap-2">
          <button className="btn-ghost" title="Duplicate" onClick={() => act(() => api.duplicate(p.id), "Project duplicated")}><Copy className="h-4 w-4" /></button>
          <button className="btn-ghost" title="Create backup" onClick={() => act(async () => { const b = await api.backup(p.id); notify(`Backup saved: ${b.file}`); }, "Backup created")}><Archive className="h-4 w-4" /></button>
          <button className="btn-ghost text-red-400" title="Delete" onClick={() => confirm(`Delete “${p.name}” and its files?`) && act(() => api.remove(p.id), "Project deleted")}><Trash2 className="h-4 w-4" /></button>
        </div></div>)}</div>}
  </div>;
}
