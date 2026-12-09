/** Iconos de un solo trazo, del mismo grosor, para no depender de glifos de la fuente. */
interface IconProps { className?: string }

const base = {
  width: 16,
  height: 16,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function ArrowIcon({ className = "" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" />
    </svg>
  );
}

/** Estación cerrada: una cruz. */
export function CrossIcon({ className = "" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

/** Señal de aviso: triángulo con barra. */
export function WarnIcon({ className = "" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M8 2 14.5 13.5h-13Z" />
      <path d="M8 6.5v3M8 11.75v.01" />
    </svg>
  );
}
