"use client";

import { useState, useTransition } from "react";
import {
  alertasDescanso,
  contactosPliometriaPorDia,
  resumenSetsPorCualidad,
  type CitaParaDescanso,
} from "@/lib/dipra/tablaIntensidad";
import type { DiaPlan, NivelPliometria } from "@/lib/dipra/types";
import { actualizarNivelPliometria } from "../../actions";
import { TablaReferenciaNSCA } from "./TablaReferenciaNSCA";

const NIVELES: NivelPliometria[] = ["Principiante", "Intermedio", "Avanzado"];

function formatFechaHora(iso: string) {
  return new Date(iso).toLocaleString("es-CL", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Resumen de programación semanal: sets totales por GRUPO MUSCULAR +
 * cualidad de fuerza (sumados en todos los días de la semana activa) vs.
 * el rango sugerido por la tabla de intensidad — el rango es por grupo
 * muscular, así que tracción y empuje con la misma cualidad se cuentan
 * separado, no sumados — más un recordatorio de descanso cuando un mismo
 * grupo muscular aparece más de una vez a alta intensidad (Fuerza Máxima /
 * Potencia Máxima) en la semana — cruzado con la agenda real (citas con
 * día del plan asignado) cuando hay suficientes citas agendadas. Son
 * sugerencias generales, no una validación — dependen de cada atleta.
 */
export function ResumenProgramacion({
  dias,
  citas,
  clienteId,
  nivelPliometriaInicial,
}: {
  dias: DiaPlan[];
  citas: CitaParaDescanso[];
  clienteId: string;
  nivelPliometriaInicial: NivelPliometria | null;
}) {
  const [nivelPliometria, setNivelPliometria] = useState(nivelPliometriaInicial);
  const [guardandoNivel, startGuardarNivel] = useTransition();
  const resumen = resumenSetsPorCualidad(dias);
  const alertas = alertasDescanso(dias, citas);
  const contactosPorDia = contactosPliometriaPorDia(dias, nivelPliometria);

  const cambiarNivel = (valor: string) => {
    const nuevo = (valor || null) as NivelPliometria | null;
    setNivelPliometria(nuevo);
    startGuardarNivel(() => actualizarNivelPliometria(clienteId, nuevo));
  };

  return (
    <div className="dp-surface rounded-2xl p-5 shadow-sm">
      <h3 className="dp-text-heading mb-1 font-medium">Sugerencias de programación semanal</h3>
      <p className="dp-muted mb-3 text-xs">Solo una referencia general — cada atleta puede salirse del rango.</p>

      {resumen.length === 0 && (
        <p className="dp-muted text-xs">
          Todavía no hay ningún bloque con grupo muscular + cualidad elegidos — tageá al menos uno para ver la
          sugerencia acá.
        </p>
      )}

      <div className="flex flex-col gap-2">
        {resumen.map((r) => (
          <div key={`${r.grupoMuscular}-${r.cualidad}`} className="flex flex-col gap-0.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="dp-body">
                {r.grupoMuscular} <span className="dp-muted">· {r.cualidad}</span>
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-xs font-medium text-white ${
                  r.estado === "dentro" ? "dp-bg-brand" : "dp-bg-amber"
                }`}
              >
                {r.setsTotales} sets/sem. (sugerido {r.setsSemanaSugerido[0]}-{r.setsSemanaSugerido[1]})
                {r.estado === "bajo" && " · bajo"}
                {r.estado === "sobre" && " · sobre"}
              </span>
            </div>
            {r.fila.notaSetsSemana && <p className="dp-muted text-[11px]">{r.fila.notaSetsSemana}</p>}
          </div>
        ))}
      </div>

      {contactosPorDia.length > 0 && (
        <div className="mt-2 border-t border-black/5 pt-2">
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <span className="dp-body">
              Pliometría <span className="dp-muted">· contactos por sesión (NSCA)</span>
            </span>
            <label className="flex items-center gap-1.5 text-xs">
              <span className="dp-muted">Nivel:</span>
              <select
                value={nivelPliometria ?? ""}
                onChange={(e) => cambiarNivel(e.target.value)}
                disabled={guardandoNivel}
                className="rounded-lg border border-black/10 px-1.5 py-1 text-xs outline-none focus:dp-border-brand disabled:opacity-50"
              >
                <option value="">Sin definir</option>
                {NIVELES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!nivelPliometria && (
            <p className="dp-muted mb-1.5 text-[11px]">
              Elegí el nivel del cliente para ver si los contactos por sesión están dentro del rango sugerido.
            </p>
          )}
          <div className="flex flex-col gap-1">
            {contactosPorDia.map((d) => (
              <div key={d.diaLabel} className="flex items-center justify-between gap-3 text-sm">
                <span className="dp-body">{d.diaLabel}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-xs font-medium ${
                    d.estado === null
                      ? "dp-muted"
                      : d.estado === "dentro"
                        ? "dp-bg-brand text-white"
                        : "dp-bg-amber text-white"
                  }`}
                >
                  {d.contactos} contactos
                  {d.rangoSugerido && ` (sugerido ${d.rangoSugerido[0]}-${d.rangoSugerido[1]})`}
                  {d.estado === "bajo" && " · bajo"}
                  {d.estado === "sobre" && " · sobre"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {alertas.length > 0 && (
        <div className="mt-3 flex flex-col gap-1.5 border-t border-black/5 pt-3">
          {alertas.map((a) =>
            a.horasReales !== undefined ? (
              <p key={`${a.grupoMuscular}-${a.cualidad}`} className="dp-alert text-xs">
                ⚠ {a.grupoMuscular} + {a.cualidad.toLowerCase()}: según la agenda real quedan solo {a.horasReales}h
                de descanso entre el {formatFechaHora(a.fechaDesde!)} y el {formatFechaHora(a.fechaHasta!)} — es alta
                demanda de SNC, recomendado 48-72h de por medio.
              </p>
            ) : (
              <p key={`${a.grupoMuscular}-${a.cualidad}`} className="dp-alert text-xs">
                ⚠ {a.grupoMuscular} aparece en {a.diasCount} días esta semana trabajando {a.cualidad.toLowerCase()} —
                es alta demanda de SNC, dejá 48-72h de por medio (una sesión de fuerza general/hipertrofia sobre el
                mismo grupo se recupera en 24-48h o menos). Agendá estos días para ver el descanso real.
              </p>
            )
          )}
        </div>
      )}

      <TablaReferenciaNSCA />
    </div>
  );
}
