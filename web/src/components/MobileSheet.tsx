import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export default function MobileSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (!open) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".sheet-panel", { yPercent: 100, duration: 0.32, ease: "power3.out" });
      gsap.from(".sheet-backdrop", { autoAlpha: 0, duration: 0.2 });
    });
    return () => mm.revert();
  }, { scope: root, dependencies: [open] });

  if (!open) return null;
  return (
    <div ref={root} className="fixed inset-0 z-30 md:hidden" role="dialog" aria-modal="true">
      <button type="button" aria-label="Cerrar" onClick={onClose} className="sheet-backdrop absolute inset-0 bg-black/50" />
      <div className="sheet-panel absolute inset-x-0 bottom-0 max-h-[75dvh] overflow-y-auto rounded-t-2xl border-t border-rule bg-enamel p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-rule" />
        {children}
      </div>
    </div>
  );
}
