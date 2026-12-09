import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { formatDuration, type Line, type Station } from "../lib/route";

gsap.registerPlugin(useGSAP);

const FILL: Record<Line, string> = {
  model: "bg-line-model", fast: "bg-line-fast", pc: "bg-line-pc", pending: "bg-line-pending",
};
const RING: Record<Line, string> = {
  model: "border-line-model", fast: "border-line-fast", pc: "border-line-pc", pending: "border-line-pending",
};

interface Props { stations: Station[]; durationMs?: number; pending?: boolean }

export default function RouteLine({ stations, durationMs, pending = false }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (pending) {
          gsap.fromTo(".route-train", { x: -8 }, { x: 48, duration: 0.9, ease: "sine.inOut", repeat: -1, yoyo: true });
          return;
        }
        gsap.timeline()
          .from(".route-seg", { scaleX: 0, transformOrigin: "left center", duration: 0.22, ease: "power2.out", stagger: 0.16 })
          .from(".route-stop", { scale: 0, duration: 0.2, ease: "back.out(2.2)", stagger: 0.16 }, 0)
          .from(".route-time", { autoAlpha: 0, x: -6, duration: 0.25 }, ">-0.05");
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [pending, stations.length] },
  );

  const summary = stations.map((s) => s.label + (s.ok ? "" : " (falló)")).join(", ");
  return (
    <div
      ref={root}
      role="img"
      aria-label={`Recorrido: ${summary}${durationMs != null ? `, ${formatDuration(durationMs)}` : ""}`}
      className="mt-3 flex flex-wrap items-start gap-y-3 text-xs text-mist"
    >
      {stations.map((s, i) => (
        <div key={s.id} className="flex items-start">
          {i > 0 && (
            <span
              aria-hidden
              className={
                s.line === "pending"
                  ? `route-seg mt-[7px] w-10 border-t-[6px] border-dotted ${RING[s.line]}`
                  : `route-seg mt-[7px] h-1.5 w-10 ${FILL[s.line]}`
              }
            />
          )}
          <div className="flex w-20 flex-col items-center gap-1.5 text-center">
            <span
              aria-hidden
              className={`route-stop grid size-5 place-items-center rounded-full border-4 bg-porcelain ${RING[s.line]}`}
            >
              {!s.ok && <span className="text-[10px] leading-none font-extrabold text-line-model">✕</span>}
            </span>
            <span className={s.ok ? "" : "line-through decoration-line-model decoration-2"}>{s.label}</span>
          </div>
        </div>
      ))}
      {pending && <span aria-hidden className="route-train mt-1.5 ml-1 size-2.5 rounded-full bg-porcelain" />}
      {!pending && durationMs != null && (
        <span className="route-time label mt-1 ml-3 text-porcelain">{formatDuration(durationMs)}</span>
      )}
    </div>
  );
}
