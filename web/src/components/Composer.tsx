import { useState } from "react";
import { ArrowIcon } from "./Icon";

interface Props { disabled: boolean; offline: boolean; onSend: (text: string) => void; onRetryServer: () => void }

export default function Composer({ disabled, offline, onSend, onRetryServer }: Props) {
  const [text, setText] = useState("");
  const submit = () => {
    const value = text.trim();
    if (!value || disabled) return;
    onSend(value);
    setText("");
  };
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); submit(); }}
      className="border-t border-rule p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-12 md:py-5"
    >
      {offline && (
        <p className="mx-auto mb-2 flex max-w-3xl items-center gap-3 text-sm text-mist">
          El servidor no responde.
          <button type="button" onClick={onRetryServer} className="text-porcelain underline underline-offset-4">Reintentar</button>
        </p>
      )}
      <div className="mx-auto flex max-w-3xl items-end gap-3 rounded-2xl border border-rule bg-enamel-2 px-4 py-3 focus-within:border-mist">
        <label htmlFor="msg" className="sr-only">Mensaje para Jarvis</label>
        <textarea
          id="msg"
          rows={1}
          value={text}
          disabled={offline}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
          }}
          placeholder="Pídele algo a Jarvis…"
          className="max-h-40 flex-1 resize-none bg-transparent text-base outline-none [field-sizing:content] placeholder:text-mist/70"
        />
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          className="shrink-0 rounded-full bg-signal px-4 py-2 text-sm font-semibold uppercase tracking-wider disabled:opacity-40"
        >
          <span className="flex items-center gap-2">Enviar <ArrowIcon /></span>
        </button>
      </div>
    </form>
  );
}
