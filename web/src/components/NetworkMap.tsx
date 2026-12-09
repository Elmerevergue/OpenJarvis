import { linkPath, NODES, SERVER, type MapNode, type NodeId } from "../lib/nodes";

interface Props { variant: "map" | "strip"; selected: NodeId; online: boolean; onSelect: (id: NodeId) => void }

const BORDER = { pc: "border-line-pc", fast: "border-line-fast" } as const;
const STROKE = { pc: "stroke-line-pc", fast: "stroke-line-fast" } as const;
const FILL = { pc: "bg-line-pc", fast: "bg-line-fast" } as const;

/** Estación: porcelana con borde de su línea. Intercambio: círculo doble. Futuro: ámbar punteado. */
function Dot({ node, online, selected }: { node: MapNode; online: boolean; selected: boolean }) {
  // La selección es un aro porcelana exterior (el ámbar queda solo para "próximamente").
  const ring = selected ? "outline-2 outline-offset-[5px] outline-porcelain" : "";
  if (node.interchange) {
    return (
      <span
        aria-hidden
        className={`block size-9 rounded-full border-[5px] bg-enamel shadow-[0_0_0_3px_var(--color-enamel),0_0_0_6px_var(--color-porcelain)] ${
          online ? "border-porcelain" : "border-dashed border-line-model"
        } ${ring}`}
      />
    );
  }
  if (node.phase) {
    return <span aria-hidden className={`block size-5 rounded-full border-2 border-dashed border-line-pending bg-enamel ${ring}`} />;
  }
  return <span aria-hidden className={`block size-6 rounded-full border-[5px] bg-porcelain ${BORDER[node.line ?? "pc"]} ${ring}`} />;
}

function nodeLabel(n: MapNode) {
  return n.phase ? `${n.label}, próximamente en la fase ${n.phase}` : n.label;
}

export default function NetworkMap({ variant, selected, online, onSelect }: Props) {
  if (variant === "strip") {
    return (
      <ul aria-label="Red de dispositivos" className="flex items-center overflow-x-auto px-4 py-3 [scrollbar-width:none]">
        {NODES.map((n, i) => (
          <li key={n.id} className="flex shrink-0 items-center">
            {i > 0 && (
              <span
                aria-hidden
                className={`h-1 w-6 ${n.phase ? "border-t-4 border-dotted border-line-pending" : FILL[n.line ?? "pc"]}`}
              />
            )}
            <button type="button" onClick={() => onSelect(n.id)} aria-pressed={selected === n.id} aria-label={nodeLabel(n)}
              className="flex flex-col items-center gap-1.5 px-2 py-1">
              <Dot node={n} online={online} selected={selected === n.id} />
              <span className="label whitespace-nowrap">{n.label}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div aria-label="Red de dispositivos" role="group" className="relative mx-auto mb-10 h-[290px] w-full max-w-[460px]">
      {/* preserveAspectRatio="none" + trazo sin escala: las líneas siguen a los nodos en %. */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        {NODES.filter((n) => !n.interchange).map((n) => (
          <path
            key={n.id}
            d={linkPath(SERVER, n)}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            strokeWidth={n.phase ? 3 : 6}
            strokeDasharray={n.phase ? "7 7" : online ? undefined : "2 8"}
            className={n.phase ? "stroke-line-pending" : online ? STROKE[n.line ?? "pc"] : "stroke-line-model"}
          />
        ))}
      </svg>
      {NODES.map((n) => {
        // La etiqueta cuelga del lado opuesto a la línea: arriba en los nodos superiores
        // y en el intercambio (ninguna línea sale de él hacia arriba en vertical).
        const labelUp = n.y < SERVER.y || n.interchange;
        const label = `left-1/2 -translate-x-1/2 ${labelUp ? "bottom-full mb-2.5" : "top-full mt-2.5"}`;
        return (
          <button
            key={n.id}
            type="button"
            onClick={() => onSelect(n.id)}
            aria-pressed={selected === n.id}
            aria-label={nodeLabel(n)}
            style={{ left: `${n.x}%`, top: `${n.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
          >
            <Dot node={n} online={online} selected={selected === n.id} />
            <span className={`absolute flex flex-col items-center ${label}`}>
              {labelUp && n.phase && <span className="text-[11px] whitespace-nowrap text-line-pending">fase {n.phase}</span>}
              <span className="label whitespace-nowrap text-porcelain">{n.label}</span>
              {!labelUp && n.phase && <span className="text-[11px] whitespace-nowrap text-line-pending">fase {n.phase}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
