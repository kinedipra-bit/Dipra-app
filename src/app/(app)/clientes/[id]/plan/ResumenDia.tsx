import { calcVolumenDia, cargaTipoEfectivo } from "@/lib/dipra/calc";
import type { DiaPlan } from "@/lib/dipra/types";
import { normalizeLink } from "@/lib/youtube";

// Migrado desde ResumenDia (dipra-app.jsx líneas 661-703).
export function ResumenDia({ dia }: { dia: DiaPlan }) {
  const vol = calcVolumenDia(dia);
  return (
    <div className="dp-surface rounded-2xl p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="dp-text-heading font-[family-name:var(--font-display)] font-semibold">{dia.label}</h3>
          {dia.foco && <p className="dp-muted text-xs">{dia.foco}</p>}
        </div>
        <span className="dp-muted font-mono text-xs">{vol.toLocaleString("es-CL")} kg vol. total</span>
      </div>
      <div className="space-y-4">
        {dia.bloques.map((b) => (
          <div key={b.id}>
            <p className="dp-text-brand mb-1 text-base font-semibold tracking-wide uppercase">{b.title}</p>
            {b.exercises.length === 0 ? (
              <p className="dp-muted text-xs">Sin ejercicios.</p>
            ) : (
              <div className="divide-y divide-black/5">
                {b.exercises.map((e) => {
                  const pesosSeries = (e.pesosSeries ?? []).filter((p) => Number(p) > 0);
                  const kgTexto =
                    pesosSeries.length > 0
                      ? pesosSeries.map((p) => Number(p) || 0).join("/")
                      : String(e.kg ?? 0);
                  const tipo = cargaTipoEfectivo(e);
                  const cargaTexto =
                    tipo === "banda"
                      ? "Banda"
                      : tipo === "peso_corporal"
                        ? "Peso corporal"
                        : tipo === "tiempo"
                          ? e.tiempoSerie || "—"
                          : tipo === "vueltas"
                            ? `${e.vueltas ?? 0} vueltas`
                            : `${kgTexto}kg${e.pesoCadaUno ? " c/u" : ""}`;
                  return (
                    // Nombre y detalle van en líneas separadas (no un flex row
                    // en una sola línea) — con la tarjeta angosta de "Resumen
                    // de la semana" (w-72, una por día), el detalle con
                    // tempo/descanso/RPE no entraba al lado del nombre y se
                    // desbordaba de la columna, superponiéndose con la del
                    // día de al lado.
                    <div key={e.id} className="py-1.5">
                      {e.link ? (
                        <a
                          href={normalizeLink(e.link)}
                          target="_blank"
                          rel="noreferrer"
                          className="dp-text-brand block truncate text-sm underline"
                        >
                          {e.nombre}
                        </a>
                      ) : (
                        <span className="dp-ink block truncate text-sm">{e.nombre}</span>
                      )}
                      {e.comentarioCliente && (
                        <p className="dp-text-amber mt-0.5 text-[11px]">&ldquo;{e.comentarioCliente}&rdquo;</p>
                      )}
                      <span className="dp-muted block text-xs font-mono">
                        {e.series}×{e.reps}
                        {e.unilateral ? " c/u" : ""}×{cargaTexto}
                        {e.tipoCarga ? ` (${e.tipoCarga})` : ""}
                        {e.rpe ? ` · RPE ${e.rpe}` : ""}
                        {e.rir ? ` · RIR ${e.rir}` : ""}
                        {e.tut ? ` · Tempo ${e.tut}` : ""}
                        {e.descanso ? ` · Desc. ${e.descanso}` : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
