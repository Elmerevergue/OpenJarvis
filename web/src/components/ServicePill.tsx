export type Service = "checking" | "online" | "down";

const TEXT: Record<Service, string> = {
  checking: "Conectando…",
  online: "Servicio normal",
  down: "Servicio suspendido",
};

export default function ServicePill({ service }: { service: Service }) {
  return (
    <span role="status" className="flex items-center gap-2 text-sm">
      {service === "online" && <span aria-hidden className="h-1.5 w-6 rounded-full bg-line-pc" />}
      {service === "checking" && <span aria-hidden className="w-6 border-t-[3px] border-dotted border-mist" />}
      {service === "down" && <span aria-hidden className="w-6 border-t-[3px] border-dashed border-line-model" />}
      <span className={service === "down" ? "line-through decoration-line-model decoration-2" : service === "checking" ? "text-mist" : ""}>
        {TEXT[service]}
      </span>
    </span>
  );
}
