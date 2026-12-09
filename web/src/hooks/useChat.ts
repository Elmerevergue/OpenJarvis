import { useCallback, useRef, useState } from "react";
import { api, ApiError, errorText } from "../lib/api";
import type { ChatMessage, JarvisMeta } from "../lib/types";

export interface Turn {
  id: string;
  role: "user" | "jarvis";
  text: string;
  status: "pending" | "done" | "error";
  meta?: JarvisMeta;
  error?: string;
  errorStatus?: number;
}

const history = (turns: Turn[]): ChatMessage[] =>
  turns
    .filter((t) => t.status === "done")
    .map((t) => ({ role: t.role === "user" ? "user" : "assistant", content: t.text }));

export function useChat(model: string) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const turnsRef = useRef<Turn[]>([]);
  turnsRef.current = turns;

  const ask = useCallback(
    async (prior: Turn[], text: string) => {
      const user: Turn = { id: crypto.randomUUID(), role: "user", text, status: "done" };
      const reply: Turn = { id: crypto.randomUUID(), role: "jarvis", text: "", status: "pending" };
      setTurns([...prior, user, reply]);
      const patch = (p: Partial<Turn>) =>
        setTurns((all) => all.map((t) => (t.id === reply.id ? { ...t, ...p } : t)));
      try {
        const res = await api.chat(model, [...history(prior), { role: "user", content: text }]);
        patch({ status: "done", text: res.choices[0]?.message.content ?? "", meta: res.jarvis });
      } catch (err) {
        patch({
          status: "error",
          error: errorText(err),
          errorStatus: err instanceof ApiError ? err.status : undefined,
        });
      }
    },
    [model],
  );

  const send = useCallback((text: string) => ask(turnsRef.current, text), [ask]);

  /** Quita el par fallido (orden + error) y vuelve a mandar la misma orden. */
  const retry = useCallback(
    (replyId: string) => {
      const all = turnsRef.current;
      const i = all.findIndex((t) => t.id === replyId);
      if (i < 1) return Promise.resolve();
      return ask(all.slice(0, i - 1), all[i - 1].text);
    },
    [ask],
  );

  return { turns, send, retry, busy: turns.some((t) => t.status === "pending") };
}
