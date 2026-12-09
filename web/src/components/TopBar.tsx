import Clock from "./Clock";
import ServicePill, { type Service } from "./ServicePill";

export type Page = "panel" | "ajustes";
export const PAGES: { id: Page; label: string }[] = [
  { id: "panel", label: "Panel" },
  { id: "ajustes", label: "Ajustes" },
];

interface Props { service: Service; model: string; page: Page; onNavigate: (p: Page) => void }

export default function TopBar({ service, model, page, onNavigate }: Props) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-5 border-b border-rule px-4 md:px-8">
      <span className="text-xl font-extrabold tracking-[0.14em]">JARVIS</span>
      <ServicePill service={service} />
      {model && <span className="label hidden lg:inline">{model}</span>}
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
