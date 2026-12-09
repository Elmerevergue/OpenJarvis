export type NodeId = "server" | "pc" | "phone" | "voice" | "pi" | "esp32";

export interface MapNode {
  id: NodeId;
  label: string;
  x: number; // 0-100 dentro del mapa cuadrado
  y: number;
  interchange?: boolean;
  phase?: number; // fase futura del roadmap; sin fase = activo hoy
  /** Tinta de la línea que lo une al servidor (los nodos de fase van en ámbar). */
  line?: "pc" | "fast";
  about: string;
}

export const NODES: MapNode[] = [
  { id: "server", label: "Servidor", x: 50, y: 45, interchange: true,
    about: "El cerebro: atiende el chat, el atajo y las herramientas en 127.0.0.1:8000." },
  { id: "pc", label: "Esta PC", x: 84, y: 72, line: "pc",
    about: "Volumen, brillo, memoria y ventanas de esta computadora." },
  { id: "phone", label: "Celular", x: 16, y: 72, line: "fast",
    about: "Abre esta misma dirección por Tailscale (tailscale serve). El acceso de fuera se completa en la fase 7." },
  { id: "voice", label: "Voz", x: 16, y: 14, phase: 2,
    about: "Palabra de activación, voz a texto y respuesta hablada." },
  { id: "pi", label: "Raspberry Pi", x: 84, y: 14, phase: 3,
    about: "Centro de comunicación de la casa." },
  { id: "esp32", label: "ESP32", x: 50, y: 92, phase: 5,
    about: "Nodos físicos: sensores y relés." },
];

export const SERVER = NODES[0];

/** Trazo de metro: recto y luego a 45 grados, en coordenadas 0-100. */
export function linkPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (adx >= ady) {
    const hx = a.x + Math.sign(dx) * (adx - ady);
    return `M${a.x} ${a.y} H${hx} L${b.x} ${b.y}`;
  }
  const vy = a.y + Math.sign(dy) * (ady - adx);
  return `M${a.x} ${a.y} V${vy} L${b.x} ${b.y}`;
}
