import { useEffect, useRef } from "react";
import type { useChat } from "../hooks/useChat";
import Composer from "./Composer";
import EmptyState from "./EmptyState";
import Message from "./Message";

interface Props {
  chat: ReturnType<typeof useChat>;
  online: boolean;
  onRetryServer: () => void;
  onOpenSettings: () => void;
}

export default function ChatPanel({ chat, online, onRetryServer, onOpenSettings }: Props) {
  const endRef = useRef<HTMLDivElement>(null);
  const last = chat.turns.at(-1);
  useEffect(() => {
    // Sin valor de retorno: en Chromium reciente scrollIntoView() devuelve una
    // Promise, y React la tomaría como función de limpieza.
    endRef.current?.scrollIntoView({ block: "end" });
  }, [chat.turns.length, last?.status]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 md:px-12" aria-live="polite">
        {chat.turns.length === 0 ? (
          <EmptyState onPick={chat.send} disabled={!online} />
        ) : (
          <ol className="mx-auto flex w-full max-w-3xl flex-col gap-7">
            {chat.turns.map((t) => (
              <Message key={t.id} turn={t} onRetry={() => void chat.retry(t.id)} onOpenSettings={onOpenSettings} />
            ))}
          </ol>
        )}
        <div ref={endRef} />
      </div>
      <Composer disabled={!online || chat.busy} offline={!online} onSend={chat.send} onRetryServer={onRetryServer} />
    </div>
  );
}
