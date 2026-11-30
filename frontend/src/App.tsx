import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, Command } from "lucide-react";
import { NAV, type PageId } from "./lib/nav";
import { DEMO } from "./services/api";
import Home from "./pages/Home"; import Projects, { NewProjectDialog } from "./pages/Projects";
import Models from "./pages/Models"; import Settings from "./pages/Settings"; import Planned from "./pages/Planned";
import AgentDesk from "./pages/AgentDesk";

interface Note { id: number; msg: string; level: "info" | "error" }

export default function App() {
  const [page, setPage] = useState<PageId>("home");
  const [showNew, setShowNew] = useState(false); const [palette, setPalette] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]); const [showNotes, setShowNotes] = useState(false);
  const [key, setKey] = useState(0); const [q, setQ] = useState("");
  const notify = useCallback((msg: string, level: "info" | "error" = "info") => setNotes(n => [{ id: Date.now() + Math.random(), msg, level }, ...n].slice(0, 30)), []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(p => !p); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") { e.preventDefault(); setShowNew(true); }
      else if (e.key === "Escape") { setPalette(false); setShowNotes(false); }
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, []);

  const commands = useMemo(() => [{ label: "New project", run: () => setShowNew(true) },
    ...NAV.map(n => ({ label: `Go to ${n.label}`, run: () => setPage(n.id) }))], []);
  const filtered = commands.filter(c => c.label.toLowerCase().includes(q.toLowerCase()));
  const item = NAV.find(n => n.id === page)!;

  return <div className="flex h-screen">
    <aside className="flex w-56 shrink-0 flex-col border-r border-ink-700 bg-ink-900 p-3">
      <div className="mb-5 px-2 pt-2"><div className="text-sm font-semibold tracking-[0.18em] text-zinc-100">FREEVERSE</div>
        <div className="text-[10px] tracking-[0.28em] text-zinc-500">STUDIO</div></div>
      <nav className="flex-1 space-y-0.5">{NAV.map(n => <button key={n.id} onClick={() => setPage(n.id)} aria-current={page === n.id}
        className={`flex w-full items-center gap-3 rounded-lg border-l-2 px-3 py-2 text-sm transition-colors ${page === n.id ? "border-accent-400 bg-ink-800 text-zinc-100" : "border-transparent text-zinc-400 hover:bg-ink-700 hover:text-zinc-200"}`}>
        <n.icon className="h-4 w-4" />{n.label}</button>)}</nav>
      <div className="px-2 text-[10px] text-zinc-600">v0.1.0 · local-first</div>
    </aside>
    <main className="relative flex-1 overflow-auto">
      <div className="sticky top-0 z-10 flex justify-end gap-2 bg-ink-950/80 px-8 py-3 backdrop-blur">
        <button className="btn-ghost" onClick={() => setPalette(true)} title="Command palette (Ctrl+K)"><Command className="h-4 w-4" />Ctrl+K</button>
        <button className="btn-ghost relative" onClick={() => setShowNotes(s => !s)} title="Notifications" aria-label="Notifications"><Bell className="h-4 w-4" />
          {notes.length > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-accent-500 px-1 text-[10px] text-zinc-50">{notes.length}</span>}</button>
        {showNotes && <div className="card absolute right-8 top-12 w-80 p-3 text-sm shadow-xl">
          {notes.length === 0 ? <div className="text-zinc-500">No notifications.</div> : notes.map(n => <div key={n.id} className={`py-1 ${n.level === "error" ? "text-red-300" : ""}`}>{n.msg}</div>)}</div>}
      </div>
      <div className="mx-auto max-w-6xl px-8 pb-10">
        {DEMO && <div className="mb-4 rounded-lg border border-ink-600 bg-ink-800 px-3 py-2 text-xs text-zinc-300">Browser preview: data is kept in memory only and resets on reload. The real app stores projects on disk via the local backend.</div>}
        {page === "home" && <Home go={setPage} openNew={() => setShowNew(true)} />}
        {page === "agents" && <AgentDesk notify={notify} />}
        {page === "projects" && <Projects notify={notify} refreshKey={key} />}
        {page === "models" && <Models />}
        {page === "settings" && <Settings notify={notify} />}
        {item.milestone && !["home", "projects", "models", "settings"].includes(page) && <Planned item={item} />}
      </div>
    </main>
    {showNew && <NewProjectDialog onClose={() => setShowNew(false)} onCreated={m => { notify(m); setKey(k => k + 1); }} />}
    {palette && <div className="fixed inset-0 z-50 grid place-items-start justify-center bg-black/60 pt-32" onClick={() => setPalette(false)}>
      <div className="card w-[480px] p-2" onClick={e => e.stopPropagation()}>
        <input autoFocus className="input mb-2" placeholder="Type a command…" value={q} onChange={e => setQ(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && filtered[0]) { filtered[0].run(); setPalette(false); setQ(""); } }} />
        {filtered.map(c => <button key={c.label} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-ink-700" onClick={() => { c.run(); setPalette(false); setQ(""); }}>{c.label}</button>)}</div></div>}
  </div>;
}
