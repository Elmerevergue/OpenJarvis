import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { formatDuration, type Line, type Station } from "../lib/route";
import { CrossIcon } from "./Icon";

gsap.registerPlugin(useGSAP);

const FILL: Record<Line, string> = {
  model: "bg-line-model", fast: "bg-line-fast", pc: "bg-line-pc", pending: "bg-line-pending",
};
const RING: Record<Line, string> = {
  model: "border-line-model", fast: "border-line-fast", pc: "border-line-pc", pending: "border-line-pending",
};

interface Props {
  stations: Station[];
  durationMs?: number;
  /** Esperando respuesta: el último tramo es punteado y un tren lo recorre. */
  pending?: boolean;
  /** Sin animación de entrada (recorridos de ejemplo). */
  still?: boolean;
  className?: string;
}

/** Un tramo es punteado si aún no se recorre (pendiente) o si quedó roto (falló). */
const isDotted = (s: Station) => s.line === "pending" || !s.ok;

export default function RouteLine({ stations, durationMs, pending = false, still = false, className = "mt-3" }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (still) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (pending) {
          // El tren avanza siempre hacia adelante sobre el tramo punteado.
          gsap.fromTo(
            ".route-train",
            { x: 0 },
            {
              // Recorre todo el tramo, mida lo que mida (más corto en celular).
              x: (_i: number, el: HTMLElement) => (el.parentElement?.offsetWidth ?? 40) - el.offsetWidth,
              duration: 0.9,
              ease: "none",
              repeat: -1,
            },
          );
          return;
        }
        gsap.timeline()
          .from(".route-seg", { scaleX: 0, transformOrigin: "left center", duration: 0.22, ease: "power2.out", stagger: 0.16 })
          .from(".route-stop", { scale: 0, duration: 0.24, ease: "expo.out", stagger: 0.16 }, 0)
          .from(".route-time", { autoAlpha: 0, x: -6, duration: 0.25 }, ">-0.05");
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [pending, still, stations.length] },
  );

  const summary = stations.map((s) => s.label + (s.ok ? "" : " (falló)")).join(", ");
  return (
    <div
      ref={root}
      role="img"
      aria-label={`Recorrido: ${summary}${durationMs != null ? `, ${formatDuration(durationMs)}` : ""}`}
      className={`flex flex-wrap items-start gap-y-3 text-xs text-mist ${className}`}
    >
      {stations.map((s, i) => {
        const tint = s.ok ? s.line : "model";
        const last = i === stations.length - 1;
        return (
          <div key={s.id} className="flex items-start">
            {i > 0 && (
              <span aria-hidden className="route-seg relative mt-[7px] w-6 sm:w-10">
                {isDotted(s) ? (
                  <span className={`block border-t-[6px] border-dotted ${RING[tint]}`} />
                ) : (
                  <span className={`block h-1.5 ${FILL[tint]}`} />
                )}
                {pending && last && (
                  <span className="route-train absolute -top-[2px] left-0 size-2.5 rounded-full bg-porcelain" />
                )}
              </span>
            )}
            <div className="flex w-16 flex-col items-center gap-1.5 text-center sm:w-20">
              <span
                aria-hidden
                className={`route-stop grid size-5 place-items-center rounded-full border-4 bg-porcelain ${RING[tint]}`}
              >
                {!s.ok && <CrossIcon className="size-2.5 text-line-model" />}
              </span>
              <span className={s.ok ? "" : "line-through decoration-line-model decoration-2"}>{s.label}</span>
            </div>
          </div>
        );
      })}
      {!pending && durationMs != null && (
        <span className="route-time label mt-1 ml-3 text-porcelain">{formatDuration(durationMs)}</span>
      )}
    </div>
  );
}
