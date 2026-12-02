"use client";

// Escala EVA (0-10) con carita por nivel — antes el dolor se pedía en una
// escala 0-5 sin referencia visual, distinta de la que se usa clínicamente
// (0-10). Las caritas van de "sin dolor" a "dolor insoportable", gradiente
// simple para que el cliente elija rápido sin tener que pensar el número.
const CARAS: { valor: number; emoji: string }[] = [
  { valor: 0, emoji: "😄" },
  { valor: 1, emoji: "😊" },
  { valor: 2, emoji: "🙂" },
  { valor: 3, emoji: "😐" },
  { valor: 4, emoji: "😕" },
  { valor: 5, emoji: "😟" },
  { valor: 6, emoji: "😣" },
  { valor: 7, emoji: "😖" },
  { valor: 8, emoji: "😫" },
  { valor: 9, emoji: "😢" },
  { valor: 10, emoji: "😭" },
];

export function EscalaDolorEva({
  value,
  onChange,
  readOnly = false,
}: {
  value: number | null;
  onChange?: (value: number) => void;
  readOnly?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {CARAS.map((c) => {
        const activo = value === c.valor;
        return (
          <button
            key={c.valor}
            type="button"
            disabled={readOnly}
            onClick={() => onChange?.(c.valor)}
            title={`${c.valor}/10`}
            className={`flex h-11 w-9 flex-col items-center justify-center gap-0.5 rounded-lg font-mono text-[10px] font-semibold transition-colors ${
              activo ? "dp-bg-brand text-white" : "dp-bg-white-10 dp-body hover:dp-bg-white-5"
            } ${readOnly ? "cursor-default" : ""}`}
          >
            <span className="text-base leading-none">{c.emoji}</span>
            <span>{c.valor}</span>
          </button>
        );
      })}
    </div>
  );
}

// Carita de un valor puntual ya guardado — para mostrarlo compacto en
// vistas de solo lectura (ej. el resumen del profesional en Tareas) sin
// repetir las 11 opciones.
export function caraDolor(valor: number): string {
  return CARAS.find((c) => c.valor === valor)?.emoji ?? "❓";
}
