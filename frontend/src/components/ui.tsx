import { type ReactNode } from "react";
import { Loader2, AlertTriangle } from "lucide-react";
export const Spinner = () => <Loader2 className="h-4 w-4 animate-spin text-zinc-400" aria-label="Loading" />;
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><div className="flex-1">{message}</div>
    {onRetry && <button className="btn-ghost" onClick={onRetry}>Retry</button>}</div>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="card flex flex-col items-center gap-2 p-10 text-center"><div className="font-medium">{title}</div>
    <div className="max-w-md text-sm text-zinc-400">{children}</div></div>;
}
export const Header = ({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) =>
  <div className="mb-6 flex items-end justify-between"><div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
    {sub && <p className="mt-1 text-sm text-zinc-400">{sub}</p>}</div>{action}</div>;
export function Meter({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div><div className="mb-1 flex justify-between text-xs text-zinc-400"><span>{label}</span><span>{detail}</span></div>
    <div className="h-1.5 rounded-full bg-ink-700"><div className="h-full rounded-full bg-accent-400 transition-all"
      style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div></div>;
}
