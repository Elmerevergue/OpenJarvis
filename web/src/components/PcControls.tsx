import { useState } from "react";
import { api, errorText } from "../lib/api";
import type { PcStatus } from "../lib/types";
import type { usePoll } from "../hooks/usePoll";

const gb = (n: number) => n.toLocaleString("es", { maximumFractionDigits: 1 });

function Meter({ label, value, detail }: { label: string; value: number | null; detail?: string }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="label">{label}</span>
        <span className="text-xl font-semibold">{value == null ? "—" : `${value} %`}</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-rule" aria-hidden>
        {value != null && (
          <>
            <div className="absolute inset-y-0 left-0 rounded-full bg-line-pc transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${value}%` }} />
            <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-line-pc bg-porcelain transition-[left] duration-500 motion-reduce:transition-none" style={{ left: `${value}%` }} />
          </>
        )}
      </div>
      {detail && <p className="mt-1.5 text-xs text-mist">{detail}</p>}
    </div>
  );
}

function Slider({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value;
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline justify-between">
        <span className="label">{label}</span>
        <span className="text-xl font-semibold">{shown} %</span>
      </span>
      <input
        type="range" min={0} max={100} step={1} value={shown}
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={() => { if (draft != null) { onCommit(draft); setDraft(null); } }}
        onKeyUp={() => { if (draft != null) { onCommit(draft); setDraft(null); } }}
        className="w-full accent-[var(--color-line-pc)]"
      />
    </label>
  );
}

export default function PcControls({ poll }: { poll: ReturnType<typeof usePoll<PcStatus>> }) {
  const [error, setError] = useState<string | null>(null);
  const s = poll.data;
  if (poll.error && !s) return <p className="text-mist">{errorText(poll.error)}</p>;
  if (!s) return <p className="text-mist">Leyendo la PC…</p>;

  const apply = async (fn: () => Promise<Partial<PcStatus>>) => {
    setError(null);
    try {
      const patch = await fn();
      poll.setData((prev) => (prev ? { ...prev, ...patch } : prev));
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Meter label="RAM" value={s.ram.percent} detail={`${gb(s.ram.used_gb)} de ${gb(s.ram.total_gb)} GB`} />
      <Meter label="CPU" value={s.cpu.percent} />
      {s.disk && <Meter label="Disco" value={s.disk.percent} />}
      {s.battery && <Meter label="Batería" value={s.battery.percent} detail={s.battery.plugged ? "Enchufada" : "Con batería"} />}
      <hr className="border-rule" />
      {s.volume ? (
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Slider label="Volumen" value={s.volume.level} onCommit={(v) => apply(async () => ({ volume: await api.setVolume(v) }))} />
          </div>
          <button
            type="button"
            aria-pressed={s.volume.muted}
            onClick={() => apply(async () => ({ volume: await api.setMute(!s.volume!.muted) }))}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${s.volume.muted ? "border-line-pending text-line-pending line-through" : "border-porcelain"}`}
          >
            {s.volume.muted ? "Silenciado" : "Silenciar"}
          </button>
        </div>
      ) : <p className="text-sm text-mist">Volumen no disponible en este equipo.</p>}
      {s.brightness ? (
        <Slider label="Brillo" value={s.brightness.level} onCommit={(v) => apply(async () => ({ brightness: await api.setBrightness(v) }))} />
      ) : <p className="text-sm text-mist">Brillo no disponible en esta pantalla.</p>}
      {error && <p role="alert" className="text-sm text-line-model">{error}</p>}
    </div>
  );
}
