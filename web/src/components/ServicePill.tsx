export default function ServicePill({ online }: { online: boolean }) {
  return (
    <span role="status" className="flex items-center gap-2 text-sm">
      {online ? (
        <span aria-hidden className="h-1.5 w-6 rounded-full bg-line-pc" />
      ) : (
        <span aria-hidden className="w-6 border-t-[3px] border-dashed border-line-model" />
      )}
      <span className={online ? "" : "line-through decoration-line-model decoration-2"}>
        {online ? "Servicio normal" : "Servicio suspendido"}
      </span>
    </span>
  );
}
