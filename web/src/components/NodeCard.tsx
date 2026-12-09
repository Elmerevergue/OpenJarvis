import type { usePoll } from "../hooks/usePoll";
import { NODES, type NodeId } from "../lib/nodes";
import type { PcStatus } from "../lib/types";
import PcControls from "./PcControls";

interface Props { id: NodeId; pc: ReturnType<typeof usePoll<PcStatus>>; model: string; online: boolean; headingId?: string }

export default function NodeCard({ id, pc, model, online, headingId = `node-${id}` }: Props) {
  const node = NODES.find((n) => n.id === id)!;
  // Encabezado como un tramo de su línea que llega a su estación.
  const tint = node.phase ? "pending" : node.line ?? "porcelain";
  const seg = { pending: "border-t-4 border-dotted border-line-pending", pc: "h-1.5 bg-line-pc", fast: "h-1.5 bg-line-fast", porcelain: "h-1.5 bg-porcelain" }[tint];
  const stop = { pending: "border-2 border-dashed border-line-pending bg-enamel", pc: "border-4 border-line-pc bg-porcelain", fast: "border-4 border-line-fast bg-porcelain", porcelain: "border-4 border-porcelain bg-enamel" }[tint];
  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-xl border border-porcelain/25 bg-enamel-2">
      <header className="flex items-center gap-3 border-b border-rule px-5 py-4">
        <span aria-hidden className="flex items-center">
          <span className={`w-6 ${seg}`} />
          <span className={`size-4 rounded-full ${stop}`} />
        </span>
        <h2 id={headingId} className="text-lg font-extrabold uppercase tracking-[0.08em]">{node.label}</h2>
        {node.phase && (
          <span className="ml-auto rounded-full border border-dashed border-line-pending px-2.5 py-0.5 text-xs text-line-pending">
            Fase {node.phase}
          </span>
        )}
      </header>
      <div className="p-5">
        {id === "pc" ? (
          <PcControls poll={pc} />
        ) : (
          <div className="flex flex-col gap-3 text-mist">
            <p className="text-porcelain">{node.about}</p>
            {id === "server" && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="label">Estado</dt><dd className={online ? "" : "line-through"}>{online ? "En línea" : "Sin respuesta"}</dd>
                <dt className="label">Modelo</dt><dd>{model || "—"}</dd>
              </dl>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
