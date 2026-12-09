import { useState } from "react";
import { api, errorText, getKey, setKey } from "../lib/api";
import { usePoll } from "../hooks/usePoll";
import { ArrowIcon } from "../components/Icon";

export default function SettingsPage({ model }: { model: string }) {
  const [key, setKeyDraft] = useState(getKey());
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null);
  const models = usePoll(api.models, 60000);

  const save = async () => {
    setKey(key.trim());
    try {
      await api.info();
      setCheck({ ok: true, text: key.trim() ? "Llave guardada y funcionando." : "Sin llave: funciona porque el servidor no la pide." });
    } catch (err) {
      setCheck({ ok: false, text: errorText(err) });
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col gap-10 overflow-y-auto px-4 py-8 md:px-0">
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold uppercase tracking-[0.08em]">Llave de API</h2>
        <p className="text-mist">Solo hace falta si el servidor tiene <code>OPENJARVIS_API_KEY</code> (por ejemplo, al entrar desde el celular). Se guarda únicamente en este navegador.</p>
        <label htmlFor="key" className="label">Llave</label>
        <input id="key" type="password" autoComplete="off" value={key} onChange={(e) => setKeyDraft(e.target.value)}
          className="rounded-xl border border-rule bg-enamel-2 px-4 py-3 outline-none focus:border-mist" />
        <div className="flex gap-3">
          <button type="button" onClick={save} className="rounded-full bg-signal px-5 py-2 font-semibold uppercase tracking-wider"><span className="flex items-center gap-2">Guardar <ArrowIcon /></span></button>
          <button type="button" onClick={() => { setKeyDraft(""); setKey(""); setCheck(null); }} className="rounded-full border border-porcelain px-5 py-2 font-semibold uppercase tracking-wider">Borrar</button>
        </div>
        {check && <p role="status" className={check.ok ? "text-line-pc" : "text-line-model"}>{check.text}</p>}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold uppercase tracking-[0.08em]">Modelo</h2>
        <p>En uso: <strong>{model || "—"}</strong></p>
        <p className="text-sm text-mist">Se cambia en <code>~/.openjarvis/config.toml</code>. Disponibles:</p>
        <ul className="flex flex-wrap gap-2">
          {(models.data?.data ?? []).map((m) => (
            <li key={m.id} className={`rounded-full border px-3 py-1 text-sm ${m.id === model ? "border-line-model" : "border-rule text-mist"}`}>{m.id}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
