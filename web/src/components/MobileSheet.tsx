import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

interface Props { open: boolean; onClose: () => void; labelledBy: string; children: ReactNode }

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Hoja inferior para celular: foco atrapado, Escape cierra y el foco vuelve a quien la abrió. */
export default function MobileSheet({ open, onClose, labelledBy, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!open) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".sheet-panel", { yPercent: 100, duration: 0.32, ease: "power3.out" });
      gsap.from(".sheet-backdrop", { autoAlpha: 0, duration: 0.2 });
    });
    return () => mm.revert();
  }, { scope: root, dependencies: [open] });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.hasAttribute("disabled"));
      if (items.length === 0) { e.preventDefault(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div ref={root} className="fixed inset-0 z-30 md:hidden" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      <button type="button" aria-label="Cerrar" tabIndex={-1} onClick={onClose} className="sheet-backdrop absolute inset-0 bg-black/50" />
      <div
        ref={panel}
        tabIndex={-1}
        className="sheet-panel absolute inset-x-0 bottom-0 max-h-[75dvh] overflow-y-auto rounded-t-2xl border-t border-porcelain/25 bg-enamel p-4 pb-[max(1rem,env(safe-area-inset-bottom))] outline-none"
      >
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-rule" />
        {children}
      </div>
    </div>
  );
}
