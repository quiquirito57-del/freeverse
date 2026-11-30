import { api } from "../services/api";
import { useAsync } from "../components/useAsync";
import { ErrorBox, Header, Spinner } from "../components/ui";

const PROFILES = [["light", "Limited hardware: small models, one task at a time."], ["balanced", "Everyday computers."], ["performance", "Powerful hardware with a capable GPU."]];
export default function Settings({ notify }: { notify: (m: string, l?: "info" | "error") => void }) {
  const st = useAsync(api.settings, []); const sys = useAsync(api.system, []);
  const set = async (v: string) => { try { await api.setSetting("profile", v); notify(`Profile set to ${v}`); st.reload(); } catch (e) { notify((e as Error).message, "error"); } };
  if (st.loading) return <Spinner />; if (st.error) return <ErrorBox message={st.error} onRetry={st.reload} />;
  const cur = st.data!.profile ?? sys.data?.recommended_profile ?? "balanced";
  return <div><Header title="Settings" sub="Everything stays on this computer. No accounts, no telemetry." />
    <section className="card max-w-xl space-y-2 p-5"><h2 className="text-sm font-medium">Operating profile</h2>
      {PROFILES.map(([id, d]) => <label key={id} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${cur === id ? "border-accent-400 bg-ink-800" : "border-ink-600"}`}>
        <input type="radio" name="profile" checked={cur === id} onChange={() => set(id)} /><div><div className="text-sm font-medium capitalize">{id}</div><div className="text-xs text-zinc-400">{d}</div></div></label>)}
      {sys.data && <p className="text-xs text-zinc-500">Recommended for this machine: {sys.data.recommended_profile}</p>}</section>
    <section className="card mt-4 max-w-xl p-5 text-sm"><h2 className="mb-2 font-medium">Detected tools</h2>
      {sys.data && Object.entries(sys.data.tools).map(([t, ok]) => <div key={t} className="flex justify-between py-0.5"><span>{t}</span><span className={ok ? "text-emerald-400" : "text-zinc-500"}>{ok ? "found" : "not found"}</span></div>)}</section></div>;
}
