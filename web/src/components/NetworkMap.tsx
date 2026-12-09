import { linkPath, NODES, SERVER, type MapNode, type NodeId } from "../lib/nodes";

interface Props { variant: "map" | "strip"; selected: NodeId; online: boolean; onSelect: (id: NodeId) => void }

function Dot({ node, online, selected }: { node: MapNode; online: boolean; selected: boolean }) {
  const ring = selected ? "ring-2 ring-line-pending ring-offset-2 ring-offset-enamel" : "";
  if (node.interchange) {
    return <span aria-hidden className={`block size-9 rounded-full border-[5px] ${online ? "border-porcelain" : "border-line-model border-dashed"} bg-enamel outline-[3px] outline-porcelain/30 outline ${ring}`} />;
  }
  if (node.phase) {
    return <span aria-hidden className={`block size-5 rounded-full border-2 border-dashed border-line-pending bg-enamel ${ring}`} />;
  }
  return <span aria-hidden className={`block size-5 rounded-full border-4 border-enamel bg-porcelain ${ring}`} />;
}

function nodeLabel(n: MapNode) {
  return n.phase ? `${n.label}, próximamente en la fase ${n.phase}` : n.label;
}

export default function NetworkMap({ variant, selected, online, onSelect }: Props) {
  if (variant === "strip") {
    return (
      <ul aria-label="Red de dispositivos" className="flex items-center overflow-x-auto px-4 py-3">
        {NODES.map((n, i) => (
          <li key={n.id} className="flex shrink-0 items-center">
            {i > 0 && <span aria-hidden className={`h-1 w-6 ${n.phase ? "border-t-4 border-dotted border-line-pending" : "bg-porcelain/70"}`} />}
            <button type="button" onClick={() => onSelect(n.id)} aria-pressed={selected === n.id} aria-label={nodeLabel(n)}
              className="flex flex-col items-center gap-1 px-1.5">
              <Dot node={n} online={online} selected={selected === n.id} />
              <span className="label whitespace-nowrap text-[10px]">{n.label}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div aria-label="Red de dispositivos" role="group" className="relative mx-auto aspect-square w-full max-w-[460px]">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
        {NODES.filter((n) => !n.interchange).map((n) => (
          <path
            key={n.id}
            d={linkPath(SERVER, n)}
            fill="none"
            strokeLinecap="round"
            strokeWidth={n.phase ? 1.4 : 2.2}
            strokeDasharray={n.phase ? "2.5 2.5" : online ? undefined : "1 2.2"}
            className={n.phase ? "stroke-line-pending" : online ? "stroke-porcelain" : "stroke-line-model"}
          />
        ))}
      </svg>
      {NODES.map((n) => {
        // La etiqueta cuelga del lado opuesto a la línea: arriba en los nodos
        // superiores, abajo en el resto. El punto queda justo en (x, y).
        const above = n.y < SERVER.y;
        // El intercambio lleva la etiqueta arriba: ninguna línea sale en vertical
        // hacia arriba (las diagonales arrancan con un tramo horizontal).
        const labelUp = above || n.interchange;
        const label = `left-1/2 -translate-x-1/2 ${labelUp ? "bottom-full mb-2" : "top-full mt-2"}`;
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
              {above && n.phase && <span className="text-[11px] whitespace-nowrap text-line-pending">fase {n.phase}</span>}
              <span className="label whitespace-nowrap text-porcelain">{n.label}</span>
              {!above && n.phase && <span className="text-[11px] whitespace-nowrap text-line-pending">fase {n.phase}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
