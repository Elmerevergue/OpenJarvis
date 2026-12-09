import { modelLabel } from "../lib/route";
import Clock from "./Clock";
import ServicePill from "./ServicePill";

export type Page = "panel" | "ajustes";
export const PAGES: { id: Page; label: string }[] = [
  { id: "panel", label: "Panel" },
  { id: "ajustes", label: "Ajustes" },
];

interface Props { online: boolean; model: string; page: Page; onNavigate: (p: Page) => void }

export default function TopBar({ online, model, page, onNavigate }: Props) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-5 border-b border-rule px-4 md:px-8">
      <span className="text-xl font-extrabold tracking-[0.14em]">JARVIS</span>
      <ServicePill online={online} />
      {model && <span className="label hidden lg:inline">{modelLabel(model)} · {model}</span>}
      <nav aria-label="Principal" className="ml-auto hidden gap-1 md:flex">
        {PAGES.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onNavigate(p.id)}
            aria-current={page === p.id ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold uppercase tracking-[0.12em] ${
              page === p.id ? "bg-porcelain text-enamel" : "text-mist hover:text-porcelain"
            }`}
          >
            {p.label}
          </button>
        ))}
      </nav>
      <Clock className="label ml-auto md:ml-4" />
    </header>
  );
}
