const EXAMPLES: { text: string; line: string; hint: string }[] = [
  { text: "Sube el volumen a 50", line: "bg-line-fast", hint: "Atajo · sin modelo" },
  { text: "¿Cuánta RAM estoy usando?", line: "bg-line-fast", hint: "Atajo · sin modelo" },
  { text: "¿Qué ventanas tengo abiertas?", line: "bg-line-model", hint: "Gemini + herramientas" },
];

export default function EmptyState({ onPick, disabled }: { onPick: (t: string) => void; disabled: boolean }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pt-6">
      <p className="label">Órdenes de ejemplo</p>
      <ul className="flex flex-col divide-y divide-rule rounded-xl border border-rule">
        {EXAMPLES.map((ex) => (
          <li key={ex.text}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(ex.text)}
              className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-enamel-2 disabled:opacity-50"
            >
              <span aria-hidden className={`h-1.5 w-7 rounded-full ${ex.line}`} />
              <span className="flex-1 text-lg">{ex.text}</span>
              <span className="label hidden sm:inline">{ex.hint}</span>
              <span aria-hidden>→</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
