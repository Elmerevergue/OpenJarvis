import { useState } from "react";
import { api, errorText } from "../lib/api";
import type { Approval } from "../lib/types";
import { WarnIcon } from "./Icon";

export default function Alerts({ actions, onDecided }: { actions: Approval[]; onDecided: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (actions.length === 0) return null;

  const decide = async (id: string, approve: boolean) => {
    setBusy(id);
    setError(null);
    try {
      await (approve ? api.approve(id) : api.deny(id));
      onDecided();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-label="Avisos de servicio" className="border-b border-rule px-4 py-3 md:px-12">
      <p className="label mb-2 text-line-pending">Avisos · {actions.length} pendiente{actions.length > 1 ? "s" : ""}</p>
      <ul className="flex flex-col gap-2">
        {actions.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-line-pending px-4 py-3">
            <WarnIcon className="shrink-0 text-line-pending" />
            <span className="flex-1">{a.description || a.action_type}</span>
            <button type="button" disabled={busy === a.id} onClick={() => decide(a.id, false)}
              className="rounded-full border border-porcelain px-4 py-1.5 text-sm font-semibold">Negar</button>
            <button type="button" disabled={busy === a.id} onClick={() => decide(a.id, true)}
              className="rounded-full bg-signal px-4 py-1.5 text-sm font-semibold">Aprobar</button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-line-model">{error}</p>}
    </section>
  );
}
