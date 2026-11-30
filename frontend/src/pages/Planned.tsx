import { Construction } from "lucide-react";
import { Header } from "../components/ui";
import type { NavItem } from "../lib/nav";
// Honest placeholder: no fake controls. Shows what the workspace will be and when.
export default function Planned({ item }: { item: NavItem }) {
  return <div><Header title={item.label} sub={item.blurb} />
    <div className="card flex items-center gap-4 p-8"><Construction className="h-8 w-8 text-zinc-400" />
      <div><div className="font-medium">Not implemented yet — planned for Milestone {item.milestone}</div>
        <div className="text-sm text-zinc-400">This workspace has no working functionality in the current build. See docs/ROADMAP.md.</div></div></div></div>;
}
