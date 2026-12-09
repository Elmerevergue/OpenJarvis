import type { usePoll } from "../hooks/usePoll";
import { NODES, type NodeId } from "../lib/nodes";
import type { PcStatus } from "../lib/types";
import PcControls from "./PcControls";

interface Props { id: NodeId; pc: ReturnType<typeof usePoll<PcStatus>>; model: string; online: boolean }

export default function NodeCard({ id, pc, model, online }: Props) {
  const node = NODES.find((n) => n.id === id)!;
  const bar = node.phase ? "bg-line-pending" : id === "pc" ? "bg-line-pc" : "bg-porcelain";
  return (
    <section aria-labelledby={`node-${id}`} className="overflow-hidden rounded-xl border border-rule bg-enamel-2">
      <header className="flex items-center gap-3 border-b border-rule px-5 py-4">
        <span aria-hidden className={`h-7 w-1.5 rounded ${bar}`} />
        <h2 id={`node-${id}`} className="text-lg font-extrabold uppercase tracking-[0.08em]">{node.label}</h2>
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
