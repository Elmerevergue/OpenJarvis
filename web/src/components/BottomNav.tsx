import { PAGES, type Page } from "./TopBar";

export default function BottomNav({ page, onNavigate }: { page: Page; onNavigate: (p: Page) => void }) {
  return (
    <nav aria-label="Principal" className="flex border-t border-rule pb-[env(safe-area-inset-bottom)] md:hidden">
      {PAGES.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onNavigate(p.id)}
          aria-current={page === p.id ? "page" : undefined}
          className={`flex-1 py-3 text-xs font-semibold uppercase tracking-[0.14em] ${
            page === p.id ? "text-porcelain shadow-[inset_0_3px_0_var(--color-line-model)]" : "text-mist"
          }`}
        >
          {p.label}
        </button>
      ))}
    </nav>
  );
}
