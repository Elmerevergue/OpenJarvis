import type { JarvisMeta } from "./types";

export type Line = "model" | "fast" | "pc" | "pending";
export interface Station { id: string; label: string; line: Line; ok: boolean }

const TOOL_LABELS: Record<string, string> = {
  system_status: "Estado PC",
  system_volume: "Volumen",
  screen_brightness: "Brillo",
  window_manager: "Ventanas",
  calculator: "Calculadora",
  web_search: "Búsqueda web",
  think: "Pensar",
};
const PC_TOOLS = new Set(["system_status", "system_volume", "screen_brightness", "window_manager"]);

export const toolLabel = (name: string) => TOOL_LABELS[name] ?? name;

export function modelLabel(id?: string): string {
  if (!id) return "Modelo";
  if (id.startsWith("gemini")) return "Gemini";
  if (id.startsWith("claude")) return "Claude";
  return id.split(":")[0];
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
}

export const PENDING_ROUTE: Station[] = [
  { id: "start", label: "Tu orden", line: "pending", ok: true },
  { id: "wait", label: "En camino", line: "pending", ok: true },
];

/** Recorrido roto: la orden salió y se cortó en `where` (sin servidor, sin llave…). */
export function failedRoute(where: string): Station[] {
  return [
    { id: "start", label: "Tu orden", line: "model", ok: true },
    { id: "fail", label: where, line: "model", ok: false },
  ];
}

export function buildRoute(meta: JarvisMeta | undefined): Station[] {
  if (meta?.route === "fastpath") {
    const out: Station[] = [
      { id: "start", label: "Tu orden", line: "fast", ok: true },
      { id: "fast", label: "Atajo", line: "fast", ok: true },
    ];
    if (meta.tool) out.push({ id: `t0-${meta.tool}`, label: toolLabel(meta.tool), line: "pc", ok: true });
    return out;
  }
  const out: Station[] = [
    { id: "start", label: "Tu orden", line: "model", ok: true },
    { id: "model", label: modelLabel(meta?.model), line: "model", ok: true },
  ];
  (meta?.tools ?? []).forEach((t, i) =>
    out.push({
      id: `t${i}-${t.name}`,
      label: toolLabel(t.name),
      line: PC_TOOLS.has(t.name) ? "pc" : "model",
      ok: t.ok,
    }),
  );
  return out;
}
