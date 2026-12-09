import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Turn } from "../hooks/useChat";
import { buildRoute, failedRoute, PENDING_ROUTE } from "../lib/route";
import RouteLine from "./RouteLine";

interface Props { turn: Turn; onRetry: () => void; onOpenSettings: () => void }

export default function Message({ turn, onRetry, onOpenSettings }: Props) {
  if (turn.role === "user") {
    return (
      <li className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-porcelain px-4 py-3 text-enamel">
        {turn.text}
      </li>
    );
  }
  return (
    <li className="max-w-[92%] self-start">
      {turn.status === "pending" && <RouteLine stations={PENDING_ROUTE} pending />}
      {turn.status === "done" && (
        <>
          {turn.meta?.route === "fastpath" ? (
            // El atajo devuelve el texto de la herramienta, línea por línea.
            <p className="text-[17px] leading-relaxed whitespace-pre-line">{turn.text}</p>
          ) : (
            <div className="prose-jarvis text-[17px] leading-relaxed">
              <Markdown remarkPlugins={[remarkGfm]}>{turn.text}</Markdown>
            </div>
          )}
          <RouteLine stations={buildRoute(turn.meta)} durationMs={turn.meta?.duration_ms} />
        </>
      )}
      {turn.status === "error" && (
        <div>
          <RouteLine
            stations={failedRoute(turn.errorStatus === 401 ? "Llave" : turn.errorStatus ? "Servidor" : "Sin conexión")}
            className="mb-3"
          />
          <p>{turn.error}</p>
          <div className="mt-2 flex gap-4 text-sm">
            <button type="button" onClick={onRetry} className="underline underline-offset-4">Reintentar</button>
            {turn.errorStatus === 401 && (
              <button type="button" onClick={onOpenSettings} className="underline underline-offset-4">Abrir Ajustes</button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
