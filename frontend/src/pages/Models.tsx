import { api } from "../services/api";
import { useAsync } from "../components/useAsync";
import { Empty, ErrorBox, Header, Spinner } from "../components/ui";

const gb = (b: number) => (b / 1024 ** 3).toFixed(2) + " GB";
export default function Models() {
  const { data, error, loading, reload } = useAsync(api.aiModels, [], 8000);
  return <div>
    <Header title="Model Manager" sub="Models installed in your local Ollama service. Downloads are never automatic." action={<button className="btn-ghost" onClick={reload}>Refresh</button>} />
    {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> :
      !data!.available ? <Empty title="Ollama not detected">{data!.reason} Install it, start it, then press Refresh.</Empty> :
      data!.models.length === 0 ? <Empty title="Ollama is running, no models installed">Download one with <code>ollama pull</code>; in-app downloads arrive in Milestone 2.</Empty> :
      <div className="card divide-y divide-ink-700">{data!.models.map(m => <div key={m.name} className="flex justify-between p-4 text-sm">
        <span>{m.name}</span><span className="text-zinc-500">{gb(m.size_bytes)} · installed (read from Ollama)</span></div>)}</div>}
  </div>;
}
