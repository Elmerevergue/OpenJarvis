import { buildRoute } from "../lib/route";
import type { JarvisMeta } from "../lib/types";
import { ArrowIcon } from "./Icon";
import RouteLine from "./RouteLine";

/** Cada ejemplo muestra el recorrido que hará: la tesis del panel antes de la primera orden. */
const EXAMPLES: { text: string; meta: JarvisMeta }[] = [
  { text: "Sube el volumen a 50", meta: { route: "fastpath", tool: "system_volume", duration_ms: 0 } },
  { text: "¿Cuánta RAM estoy usando?", meta: { route: "fastpath", tool: "system_status", duration_ms: 0 } },
  {
    text: "¿Qué ventanas tengo abiertas?",
    meta: { route: "model", model: "gemini", tools: [{ name: "window_manager", ok: true }], duration_ms: 0 },
  },
];

export default function EmptyState({ onPick, disabled }: { onPick: (t: string) => void; disabled: boolean }) {
  return (
    <div className="mx-auto mt-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <p className="label">Órdenes de ejemplo</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mist">
          <span className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-5 rounded-full bg-line-fast" />Atajo, sin modelo</span>
          <span className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-5 rounded-full bg-line-model" />Modelo</span>
          <span className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-5 rounded-full bg-line-pc" />Herramienta de la PC</span>
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-rule rounded-xl border border-porcelain/25">
        {EXAMPLES.map((ex) => (
          <li key={ex.text}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(ex.text)}
              className="flex w-full flex-col gap-2 px-5 py-4 text-left hover:bg-enamel-2 disabled:opacity-50"
            >
              <span className="flex w-full items-center gap-4">
                <span className="flex-1 text-lg">{ex.text}</span>
                <ArrowIcon className="shrink-0" />
              </span>
              <RouteLine stations={buildRoute(ex.meta)} still className="" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
