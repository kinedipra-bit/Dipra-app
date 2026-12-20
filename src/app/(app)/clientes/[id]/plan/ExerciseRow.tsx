"use client";

import { useState } from "react";
import { cargaTipoEfectivo, volumenEjercicio, type CargaTipo } from "@/lib/dipra/calc";
import { esYoutubeVertical, normalizeLink, youtubeEmbedUrl } from "@/lib/youtube";
import {
  CUALIDADES,
  DIRECCIONES_SALTO,
  ENFASIS_SALTO,
  GRUPOS_MUSCULARES,
  TIPOS_INICIACION_SALTO,
  TIPOS_MOVIMIENTO_SALTO,
} from "@/lib/dipra/tablaIntensidad";
import type { CualidadFuerza, EjercicioPlan, EjercicioBiblioteca, GrupoMuscular } from "@/lib/dipra/types";

// Columnas de la fila editable (Ejercicio/Ser./Rep./Kg/Vol./eliminar) — el
// encabezado de la lista (PlanView/KinePlanView) importa esta misma
// constante para que los títulos queden alineados con los inputs de abajo.
export const EXERCISE_ROW_GRID_EDITABLE = "1.5fr 0.5fr 0.75fr 0.6fr 0.7fr auto";
export const EXERCISE_ROW_GRID_READONLY = "1.3fr 0.5fr 0.8fr 1fr 0.9fr";

const CAMPOS: { key: "rpe" | "rir" | "tut" | "descanso"; label: string; width?: number; placeholder?: string }[] = [
  { key: "rpe", label: "RPE" },
  { key: "rir", label: "RIR" },
  { key: "tut", label: "Tempo", width: 50, placeholder: "3-1-1" },
  { key: "descanso", label: "Desc.", width: 56 },
];

const CARGA_OPCIONES: { value: CargaTipo; label: string }[] = [
  { value: "kg", label: "Kg" },
  { value: "banda", label: "Banda" },
  { value: "peso_corporal", label: "Peso corporal" },
  { value: "tiempo", label: "Tiempo" },
  { value: "vueltas", label: "Vueltas" },
];

// Para que tocar un número no deje "01" al escribir sobre el 0 por default
// (los celulares no seleccionan el contenido del input al enfocarlo solos).
function seleccionarAlEnfocar(e: React.FocusEvent<HTMLInputElement>) {
  e.target.select();
}

/**
 * Fila de ejercicio editable, migrada desde ExerciseRow (dipra-app.jsx
 * líneas 1129-1239).
 *
 * `readOnly` / `allowClientComment` quedan cableados desde ya aunque hoy
 * esta pestaña siempre se usa en modo profesional (ambos en false): el
 * portal del atleta reusa este mismo componente pasando
 * readOnly=true (todo de solo lectura salvo que allowClientComment=true
 * habilite el campo de comentario del atleta) sin reescribirlo.
 *
 * Campos de carga extendidos (pesosSeries / tiempoSerie / tipoCarga /
 * unilateral) se muestran tanto en modo edición (inputs) como en modo
 * readOnly (texto/badges) — ver AGENTS.md del módulo de plan.
 */
export function ExerciseRow({
  ex,
  onChange,
  onRemove,
  biblioteca = [],
  onSaveToBiblioteca,
  readOnly = false,
  allowClientComment = false,
  datalistId = "biblioteca-datalist",
  etiquetaBloque,
}: {
  ex: EjercicioPlan;
  onChange: (next: EjercicioPlan) => void;
  onRemove: () => void;
  biblioteca?: EjercicioBiblioteca[];
  onSaveToBiblioteca?: (ex: { nombre: string; link: string }) => void;
  readOnly?: boolean;
  allowClientComment?: boolean;
  datalistId?: string;
  // Si se pasa (solo en el plan de fuerza), habilita que ESTE ejercicio
  // tenga su propio grupo muscular/cualidad distinto al del bloque — para
  // bloques "recíprocos" que alternan ejercicios de distinto grupo (ej.
  // goblet squat de tren inferior + pull over de tracción superior en el
  // mismo bloque). Si el ejercicio no lo pisa, hereda el del bloque.
  etiquetaBloque?: { grupoMuscular?: GrupoMuscular; cualidad?: CualidadFuerza };
}) {
  const volumen = volumenEjercicio(ex);
  const tipo = cargaTipoEfectivo(ex);
  const seriesCount = Number(ex.series) || 0;
  // Clasificación de salto (NSCA) solo tiene sentido con cualidad
  // Pliometría — ex.cualidad pisa la del bloque, igual criterio que
  // etiquetaEfectiva() en tablaIntensidad.ts.
  const esPliometria = (ex.cualidad ?? etiquetaBloque?.cualidad) === "Pliometría";
  const pesosSeriesActivo = (ex.pesosSeries ?? []).some((p) => Number(p) > 0);
  const repsSeriesActivo = (ex.repsSeries ?? []).some((r) => Number(r) > 0);
  const tiempoSeriesActivo = (ex.tiempoSeries ?? []).some((t) => t.trim());

  // El toggle "peso por serie" / "reps por serie" / "tiempo por serie"
  // arranca abierto si el ejercicio ya trae valores cargados (ej. al
  // reabrir un plan guardado).
  const [pesoPorSerieAbierto, setPesoPorSerieAbierto] = useState(pesosSeriesActivo);
  const [repsPorSerieAbierto, setRepsPorSerieAbierto] = useState(repsSeriesActivo);
  const [tiempoPorSerieAbierto, setTiempoPorSerieAbierto] = useState(tiempoSeriesActivo);
  const [videoAbierto, setVideoAbierto] = useState(false);
  const [videoAltAbierto, setVideoAltAbierto] = useState(false);
  // El toggle de grupo/cualidad propios arranca abierto solo si el ejercicio
  // ya tiene algo cargado ahí — si no, queda oculto para no repetir en cada
  // fila lo que ya dice el bloque (confuso: parecía que cada ejercicio ya
  // tenía su propio grupo/cualidad elegido).
  const [etiquetaPropiaAbierta, setEtiquetaPropiaAbierta] = useState(!!(ex.grupoMuscular || ex.cualidad));
  const [alternativaAbierta, setAlternativaAbierta] = useState(!!ex.linkAlternativo);
  const embedUrl = youtubeEmbedUrl(ex.link);
  const embedUrlAlt = youtubeEmbedUrl(ex.linkAlternativo || "");

  // Autocompletado contra la biblioteca: si el nombre tipeado matchea
  // (case-insensitive) un ejercicio de la biblioteca Y además es un ejercicio
  // DISTINTO al que había antes en esta fila, se copia su link — es decir,
  // cambiar "Rocking back lumbar" por otro ejercicio de la biblioteca
  // siempre trae el link de ese otro ejercicio, nunca deja pegado el
  // anterior. Si el nombre no cambió (solo se retocó mayúscula/espacio) no
  // se toca el link, para no pisar uno pegado a mano.
  const handleNombreChange = (nombre: string) => {
    const esOtroEjercicio = nombre.trim().toLowerCase() !== ex.nombre.trim().toLowerCase();
    // Comparación recortada (sin espacios de más al principio/final) —
    // si no, un espacio de sobra al tipear (muy común copiando y pegando
    // el nombre) hacía que no matcheara contra la biblioteca y se perdiera
    // el autocompletado del link, aunque el nombre fuera "el mismo".
    const match = biblioteca.find((b) => b.nombre.trim().toLowerCase() === nombre.trim().toLowerCase());
    if (match && (esOtroEjercicio || !ex.link)) {
      onChange({ ...ex, nombre, link: match.link });
    } else {
      onChange({ ...ex, nombre });
    }
  };

  // Antes, una vez que el nombre ya existía en la biblioteca, el botón de
  // guardar desaparecía para siempre — si el link quedaba roto (ej. video
  // bloqueado/borrado) no había forma de corregirlo desde Plan sin crear
  // otra entrada duplicada a mano en la biblioteca. Ahora sigue disponible
  // (como "Actualizar en biblioteca") mientras el link sea distinto al que
  // ya está guardado — guardarEnBiblioteca ya actualiza la entrada
  // existente en vez de duplicarla cuando el nombre matchea.
  const entradaBiblioteca = biblioteca.find(
    (b) => b.nombre.trim().toLowerCase() === (ex.nombre || "").trim().toLowerCase()
  );
  const linkCambio = !!entradaBiblioteca && entradaBiblioteca.link.trim() !== (ex.link || "").trim();
  const puedeGuardar =
    !readOnly && !!ex.nombre?.trim() && !!ex.link?.trim() && (!entradaBiblioteca || linkCambio);

  const buscarEnYoutube = () => {
    const q = encodeURIComponent(`${ex.nombre} ejercicio tecnica`);
    window.open(`https://www.youtube.com/results?search_query=${q}`, "_blank", "noopener,noreferrer");
  };

  // Activa el modo "peso por serie": prellena un array de largo `series`
  // usando los valores de pesosSeries ya guardados (si hay) y, para el
  // resto, el valor uniforme de `kg` como default.
  //
  // Al CERRAR el modo, hay que vaciar pesosSeries (no solo ocultar la
  // grilla): volumenEjercicio, el portal y la sesión del cliente deciden si
  // usan el peso por serie o el uniforme mirando si pesosSeries tiene algún
  // valor cargado — no miran este toggle, que es solo de esta fila. Si se
  // dejaba el array viejo adentro al cerrar, esos valores quedaban
  // "activos" en todos lados aunque acá se viera (y editara) el campo
  // uniforme — el profesional cambiaba el Kg uniforme sin efecto real.
  const togglePesoPorSerie = () => {
    if (pesoPorSerieAbierto) {
      setPesoPorSerieAbierto(false);
      onChange({ ...ex, pesosSeries: [] });
      return;
    }
    const base = ex.pesosSeries ?? [];
    const next = Array.from({ length: Math.max(seriesCount, 1) }, (_, i) => base[i] ?? ex.kg ?? 0);
    onChange({ ...ex, pesosSeries: next });
    setPesoPorSerieAbierto(true);
  };

  const handlePesoSerieChange = (i: number, value: string) => {
    const current = Array.from({ length: seriesCount }, (_, idx) => ex.pesosSeries?.[idx] ?? ex.kg ?? 0);
    current[i] = value === "" ? "" : Number(value);
    onChange({ ...ex, pesosSeries: current });
  };

  // Igual que togglePesoPorSerie/handlePesoSerieChange pero para reps por
  // serie (ej. pirámide/ola 5-3-3-1) — se puede usar junto con peso por
  // serie o solo (con kg uniforme).
  const toggleRepsPorSerie = () => {
    if (repsPorSerieAbierto) {
      setRepsPorSerieAbierto(false);
      onChange({ ...ex, repsSeries: [] });
      return;
    }
    const base = ex.repsSeries ?? [];
    const next = Array.from({ length: Math.max(seriesCount, 1) }, (_, i) => base[i] ?? ex.reps ?? 0);
    onChange({ ...ex, repsSeries: next });
    setRepsPorSerieAbierto(true);
  };

  const handleRepsSerieChange = (i: number, value: string) => {
    const current = Array.from({ length: seriesCount }, (_, idx) => ex.repsSeries?.[idx] ?? ex.reps ?? 0);
    current[i] = value === "" ? "" : Number(value);
    onChange({ ...ex, repsSeries: current });
  };

  // Igual que togglePesoPorSerie pero para tiempo por serie (ej. isométrico
  // que baja de 50'' a 40'' a medida que avanza la sesión) — solo tiene
  // sentido con cargaTipo "tiempo".
  const toggleTiempoPorSerie = () => {
    if (tiempoPorSerieAbierto) {
      setTiempoPorSerieAbierto(false);
      onChange({ ...ex, tiempoSeries: [] });
      return;
    }
    const base = ex.tiempoSeries ?? [];
    const next = Array.from({ length: Math.max(seriesCount, 1) }, (_, i) => base[i] ?? ex.tiempoSerie ?? "");
    onChange({ ...ex, tiempoSeries: next });
    setTiempoPorSerieAbierto(true);
  };

  const handleTiempoSerieChange = (i: number, value: string) => {
    const current = Array.from({ length: seriesCount }, (_, idx) => ex.tiempoSeries?.[idx] ?? ex.tiempoSerie ?? "");
    current[i] = value;
    onChange({ ...ex, tiempoSeries: current });
  };

  const campoInputClass =
    "font-mono text-xs border border-black/10 rounded-md px-1 py-0.5 outline-none focus:dp-border-brand text-center";

  const kgTexto = pesosSeriesActivo
    ? (ex.pesosSeries ?? []).map((p) => Number(p) || 0).join("/")
    : String(ex.kg ?? 0);
  const repsTexto = repsSeriesActivo
    ? (ex.repsSeries ?? []).map((r) => Number(r) || 0).join("/")
    : String(ex.reps ?? 0);
  const tiempoTexto = tiempoSeriesActivo
    ? (ex.tiempoSeries ?? []).filter((t) => t.trim()).join("/")
    : ex.tiempoSerie || "—";
  // Columna "Kg": si la carga no es en Kg, se muestra lo que corresponda
  // (banda/peso corporal/duración/vueltas) en vez de forzar un número sin
  // sentido — y el volumen en kg solo aplica/se muestra para carga en Kg.
  const kgColumnaTexto =
    tipo === "banda"
      ? "Banda"
      : tipo === "peso_corporal"
        ? "Peso corporal"
        : tipo === "tiempo"
          ? tiempoTexto
          : tipo === "vueltas"
            ? `${ex.vueltas ?? 0} vueltas`
            : kgTexto;

  // En modo solo-lectura (portal del cliente) no hay botón de eliminar, así
  // que se usa una grilla propia sin esa columna y con más espacio para Kg
  // (puede mostrar varios valores tipo "12/14/16/18") y Vol.
  const gridTemplateColumns = readOnly ? EXERCISE_ROW_GRID_READONLY : EXERCISE_ROW_GRID_EDITABLE;

  return (
    <div className="py-1.5">
      <div className="grid items-center gap-2" style={{ gridTemplateColumns }}>
        {readOnly ? (
          embedUrl ? (
            <button
              type="button"
              onClick={() => setVideoAbierto((v) => !v)}
              className="dp-text-brand flex items-center gap-1 truncate text-left text-sm underline decoration-dotted"
            >
              <span aria-hidden>▶</span> {ex.nombre}
            </button>
          ) : ex.link ? (
            <a
              href={normalizeLink(ex.link)}
              target="_blank"
              rel="noreferrer"
              className="dp-text-brand truncate text-sm underline"
            >
              {ex.nombre}
            </a>
          ) : (
            <span className="dp-ink truncate text-sm">{ex.nombre}</span>
          )
        ) : (
          <input
            value={ex.nombre}
            onChange={(e) => handleNombreChange(e.target.value)}
            list={datalistId}
            placeholder="Ejercicio (sugiere desde la biblioteca)"
            className="rounded-lg border border-black/10 px-2 py-1 text-sm outline-none focus:dp-border-brand"
          />
        )}

        {/* Series */}
        {readOnly ? (
          <span className="dp-body text-center font-mono text-sm">{ex.series}</span>
        ) : (
          <input
            type="number"
            value={ex.series}
            onChange={(e) => {
              const nuevaSeries = Number(e.target.value);
              // Si "peso por serie" o "reps por serie" ya estaban activos, hay que
              // redimensionar esos arrays acá mismo — si no, quedan en el largo
              // viejo (ej. 2) aunque la grilla de abajo ya se vea con 4 cajitas
              // (esas de más se ven prellenadas con el kg/reps uniforme, pero eso
              // es solo el valor de respaldo para mostrar: nunca se guardó en el
              // array real a menos que el profesional tocara esa cajita a mano).
              // Esto hacía que el plan mostrara "4 series" pero el portal del
              // cliente, que arma el texto de kg directo desde pesosSeries, solo
              // mostrara 2 valores.
              const patch: Partial<EjercicioPlan> = { series: nuevaSeries };
              if (pesosSeriesActivo) {
                patch.pesosSeries = Array.from(
                  { length: Math.max(nuevaSeries, 0) },
                  (_, i) => ex.pesosSeries?.[i] ?? ex.kg ?? 0
                );
              }
              if (repsSeriesActivo) {
                patch.repsSeries = Array.from(
                  { length: Math.max(nuevaSeries, 0) },
                  (_, i) => ex.repsSeries?.[i] ?? ex.reps ?? 0
                );
              }
              if (tiempoSeriesActivo) {
                patch.tiempoSeries = Array.from(
                  { length: Math.max(nuevaSeries, 0) },
                  (_, i) => ex.tiempoSeries?.[i] ?? ex.tiempoSerie ?? ""
                );
              }
              onChange({ ...ex, ...patch });
            }}
            onFocus={seleccionarAlEnfocar}
            className="rounded-lg border border-black/10 px-2 py-1 text-center font-mono text-sm outline-none focus:dp-border-brand"
          />
        )}

        {/* Reps (uniforme, o texto "5/3/3/1" si hay reps por serie cargado; + badge "c/u" si es unilateral) */}
        {readOnly ? (
          <span className="dp-body flex items-center justify-center gap-1 text-center font-mono text-sm">
            {repsTexto}
            {ex.unilateral && <span className="dp-text-brand text-[10px] font-semibold">c/u</span>}
          </span>
        ) : repsPorSerieAbierto ? (
          <span
            className="dp-muted flex items-center justify-center gap-1 text-center font-mono text-xs"
            title="Editando reps por serie más abajo"
          >
            por serie
            {ex.unilateral && <span className="dp-text-brand text-[10px] font-semibold">c/u</span>}
          </span>
        ) : (
          <div className="flex items-center gap-1">
            <input
              type="number"
              value={ex.reps}
              onChange={(e) => onChange({ ...ex, reps: Number(e.target.value) })}
              onFocus={seleccionarAlEnfocar}
              style={{ minWidth: 40 }}
              className="flex-1 rounded-lg border border-black/10 px-2 py-1 text-center font-mono text-sm outline-none focus:dp-border-brand"
            />
            {ex.unilateral && <span className="dp-text-brand shrink-0 text-[10px] font-semibold">c/u</span>}
          </div>
        )}

        {/* Kg/carga — qué se ve y edita acá depende de `tipo` (el selector "Carga" de
            más abajo): Kg pide número, Tiempo pide duración, Vueltas pide número de
            vueltas, Banda/Peso corporal no piden nada más (ya queda dicho con el tipo). */}
        {readOnly ? (
          <span
            className={`dp-body flex items-center justify-center gap-1 text-center ${tipo === "kg" ? "font-mono text-sm" : "text-xs"}`}
          >
            {kgColumnaTexto}
            {ex.pesoCadaUno && <span className="dp-text-brand text-[10px] font-semibold">c/u</span>}
          </span>
        ) : tipo === "tiempo" ? (
          tiempoPorSerieAbierto ? (
            <span
              className="dp-muted flex items-center justify-center gap-1 text-center font-mono text-xs"
              title="Editando tiempo por serie más abajo"
            >
              por serie
            </span>
          ) : (
            <input
              value={ex.tiempoSerie || ""}
              onChange={(e) => onChange({ ...ex, tiempoSerie: e.target.value })}
              placeholder="30 seg"
              style={{ minWidth: 40 }}
              className="flex-1 rounded-lg border border-black/10 px-2 py-1 text-center font-mono text-sm outline-none focus:dp-border-brand"
            />
          )
        ) : tipo === "vueltas" ? (
          <input
            type="number"
            value={ex.vueltas ?? 0}
            onChange={(e) => onChange({ ...ex, vueltas: Number(e.target.value) })}
            onFocus={seleccionarAlEnfocar}
            style={{ minWidth: 40 }}
            className="flex-1 rounded-lg border border-black/10 px-2 py-1 text-center font-mono text-sm outline-none focus:dp-border-brand"
          />
        ) : tipo === "banda" || tipo === "peso_corporal" ? (
          <span className="dp-muted flex items-center justify-center text-center text-xs">
            {tipo === "banda" ? "Banda" : "Peso corporal"}
          </span>
        ) : pesoPorSerieAbierto ? (
          <span
            className="dp-muted flex items-center justify-center gap-1 text-center font-mono text-xs"
            title="Editando peso por serie más abajo"
          >
            por serie
            {ex.pesoCadaUno && <span className="dp-text-brand text-[10px] font-semibold">c/u</span>}
          </span>
        ) : (
          <div className="flex items-center gap-1">
            <input
              type="number"
              value={ex.kg}
              onChange={(e) => onChange({ ...ex, kg: Number(e.target.value) })}
              onFocus={seleccionarAlEnfocar}
              style={{ minWidth: 40 }}
              className="flex-1 rounded-lg border border-black/10 px-2 py-1 text-center font-mono text-sm outline-none focus:dp-border-brand"
            />
            {ex.pesoCadaUno && <span className="dp-text-brand shrink-0 text-[10px] font-semibold">c/u</span>}
          </div>
        )}

        {tipo === "kg" ? (
          <span className="dp-muted text-right font-mono text-xs">{volumen.toLocaleString("es-CL")} kg</span>
        ) : (
          <span />
        )}
        {!readOnly && (
          <button type="button" onClick={onRemove} className="dp-muted hover:dp-alert text-sm">
            ✕
          </button>
        )}
      </div>

      {videoAbierto && embedUrl && (
        <div
          className={`mt-2 overflow-hidden rounded-lg ${
            esYoutubeVertical(ex.link) ? "aspect-[9/16] w-full max-w-[280px]" : "aspect-video w-full"
          }`}
        >
          <iframe
            src={embedUrl}
            title={`Video de ${ex.nombre}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      )}

      {videoAltAbierto && embedUrlAlt && (
        <div
          className={`mt-2 overflow-hidden rounded-lg ${
            esYoutubeVertical(ex.linkAlternativo || "") ? "aspect-[9/16] w-full max-w-[280px]" : "aspect-video w-full"
          }`}
        >
          <iframe
            src={embedUrlAlt}
            title={`Video alternativo de ${ex.nombre}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      )}

      {/* Etiqueta propia de grupo/cualidad — solo en el plan de fuerza, para bloques
          "recíprocos" donde un ejercicio no comparte el grupo muscular del bloque.
          Colapsada por default: repetirla en cada fila confundía (parecía que cada
          ejercicio ya tenía su propio grupo/cualidad elegido). */}
      {!readOnly && etiquetaBloque && (
        <div className="mt-1 pl-0.5">
          {etiquetaPropiaAbierta ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="dp-muted text-[10px] font-medium">Este ejercicio es de otro grupo:</span>
              <select
                value={ex.grupoMuscular ?? ""}
                onChange={(e) => onChange({ ...ex, grupoMuscular: (e.target.value as GrupoMuscular) || undefined })}
                className="dp-body rounded-md border border-black/10 bg-white px-1.5 py-0.5 text-[11px] outline-none focus:dp-border-brand"
              >
                <option value="">Grupo muscular…</option>
                {GRUPOS_MUSCULARES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <select
                value={ex.cualidad ?? ""}
                onChange={(e) => onChange({ ...ex, cualidad: (e.target.value as CualidadFuerza) || undefined })}
                className="dp-body rounded-md border border-black/10 bg-white px-1.5 py-0.5 text-[11px] outline-none focus:dp-border-brand"
              >
                <option value="">Cualidad de fuerza…</option>
                {CUALIDADES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setEtiquetaPropiaAbierta(false);
                  onChange({ ...ex, grupoMuscular: undefined, cualidad: undefined });
                }}
                className="dp-muted text-[10px] hover:dp-alert"
              >
                ✕ quitar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEtiquetaPropiaAbierta(true)}
              className="dp-text-brand text-[10px] font-medium hover:underline"
            >
              + Este ejercicio es de otro grupo que el bloque ({etiquetaBloque.grupoMuscular ?? "sin grupo"} ·{" "}
              {etiquetaBloque.cualidad ?? "sin cualidad"})
            </button>
          )}
        </div>
      )}

      {/* Carga extendida: tipo de carga, nota de carga, unilateral y toggle de peso por serie.
          El selector "Carga" decide qué campo se edita en la columna Kg de arriba
          (Kg, Tiempo o Vueltas) — Banda/Peso corporal no piden número, solo la nota. */}
      {!readOnly && (
        <div className="mt-1 flex flex-wrap items-center gap-3 pl-0.5">
          <div className="flex items-center gap-1">
            <span className="dp-muted text-[10px] font-medium">Carga</span>
            <select
              value={tipo}
              onChange={(e) => onChange({ ...ex, cargaTipo: e.target.value as CargaTipo })}
              className="dp-body rounded-md border border-black/10 bg-white px-1.5 py-0.5 text-[11px] outline-none focus:dp-border-brand"
            >
              {CARGA_OPCIONES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              value={ex.tipoCarga || ""}
              onChange={(e) => onChange({ ...ex, tipoCarga: e.target.value })}
              placeholder="Nota (ej. banda roja)"
              style={{ width: 110 }}
              className={campoInputClass}
            />
          </div>
          <div className="flex items-center gap-1">
            <span className="dp-muted text-[10px] font-medium">Nota reps</span>
            <input
              value={ex.notaReps || ""}
              onChange={(e) => onChange({ ...ex, notaReps: e.target.value })}
              placeholder="Ej. 5 a skip derecha y 5 izquierda"
              style={{ width: 170 }}
              className={campoInputClass}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-1 select-none">
            <input
              type="checkbox"
              checked={!!ex.unilateral}
              onChange={(e) => onChange({ ...ex, unilateral: e.target.checked })}
              className="h-3 w-3"
            />
            <span className="dp-muted text-[10px] font-medium">Unilateral (reps c/u)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1 select-none" title="Ej. dos mancuernas de 7,5 kg cada una — el volumen se calcula duplicando el kg cargado">
            <input
              type="checkbox"
              checked={!!ex.pesoCadaUno}
              onChange={(e) => onChange({ ...ex, pesoCadaUno: e.target.checked })}
              className="h-3 w-3"
            />
            <span className="dp-muted text-[10px] font-medium">Peso c/u (2 mancuernas)</span>
          </label>
          {seriesCount > 1 && tipo === "kg" && (
            <button
              type="button"
              onClick={togglePesoPorSerie}
              className="dp-text-brand text-[11px] font-medium hover:underline"
            >
              {pesoPorSerieAbierto ? "− Peso uniforme" : "+ Peso por serie"}
            </button>
          )}
          {seriesCount > 1 && (
            <button
              type="button"
              onClick={toggleRepsPorSerie}
              className="dp-text-brand text-[11px] font-medium hover:underline"
            >
              {repsPorSerieAbierto ? "− Reps uniforme" : "+ Reps por serie"}
            </button>
          )}
          {seriesCount > 1 && tipo === "tiempo" && (
            <button
              type="button"
              onClick={toggleTiempoPorSerie}
              className="dp-text-brand text-[11px] font-medium hover:underline"
            >
              {tiempoPorSerieAbierto ? "− Tiempo uniforme" : "+ Tiempo por serie"}
            </button>
          )}
        </div>
      )}

      {!readOnly && esPliometria && (
        <div className="dp-bg-faint mt-1 ml-0.5 flex flex-wrap items-center gap-3 rounded-lg px-2 py-1.5">
          <div className="flex items-center gap-1">
            <span className="dp-muted text-[10px] font-medium">Iniciación</span>
            <select
              value={ex.saltoIniciacion ?? ""}
              onChange={(e) => onChange({ ...ex, saltoIniciacion: e.target.value || undefined })}
              className="dp-body rounded-md border border-black/10 bg-white px-1.5 py-0.5 text-[11px] outline-none focus:dp-border-brand"
            >
              <option value="">—</option>
              {TIPOS_INICIACION_SALTO.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <span className="dp-muted text-[10px] font-medium">Movimiento</span>
            <select
              value={ex.saltoMovimiento ?? ""}
              onChange={(e) => onChange({ ...ex, saltoMovimiento: e.target.value || undefined })}
              className="dp-body rounded-md border border-black/10 bg-white px-1.5 py-0.5 text-[11px] outline-none focus:dp-border-brand"
            >
              <option value="">—</option>
              {TIPOS_MOVIMIENTO_SALTO.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <span className="dp-muted text-[10px] font-medium">Dirección</span>
            <select
              value={ex.saltoDireccion ?? ""}
              onChange={(e) => onChange({ ...ex, saltoDireccion: e.target.value || undefined })}
              className="dp-body rounded-md border border-black/10 bg-white px-1.5 py-0.5 text-[11px] outline-none focus:dp-border-brand"
            >
              <option value="">—</option>
              {DIRECCIONES_SALTO.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <span className="dp-muted text-[10px] font-medium">Énfasis</span>
            <select
              value={ex.saltoEnfasis ?? ""}
              onChange={(e) => onChange({ ...ex, saltoEnfasis: e.target.value || undefined })}
              className="dp-body rounded-md border border-black/10 bg-white px-1.5 py-0.5 text-[11px] outline-none focus:dp-border-brand"
            >
              <option value="">—</option>
              {ENFASIS_SALTO.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Inputs de peso por serie individual */}
      {!readOnly && tipo === "kg" && pesoPorSerieAbierto && seriesCount > 0 && (
        <div className="dp-bg-faint mt-1 ml-0.5 flex flex-wrap items-center gap-2 rounded-lg px-2 py-1">
          <span className="dp-muted text-[10px] font-medium">Kg</span>
          {Array.from({ length: seriesCount }).map((_, i) => (
            <div key={i} className="flex items-center gap-1">
              <span className="dp-muted text-[10px] font-medium">S{i + 1}</span>
              <input
                type="number"
                value={ex.pesosSeries?.[i] ?? ex.kg ?? 0}
                onChange={(e) => handlePesoSerieChange(i, e.target.value)}
                onFocus={seleccionarAlEnfocar}
                style={{ width: 48 }}
                className={campoInputClass}
              />
            </div>
          ))}
        </div>
      )}

      {/* Inputs de reps por serie individual — ej. pirámide/ola 5-3-3-1 */}
      {!readOnly && repsPorSerieAbierto && seriesCount > 0 && (
        <div className="dp-bg-faint mt-1 ml-0.5 flex flex-wrap items-center gap-2 rounded-lg px-2 py-1">
          <span className="dp-muted text-[10px] font-medium">Reps</span>
          {Array.from({ length: seriesCount }).map((_, i) => (
            <div key={i} className="flex items-center gap-1">
              <span className="dp-muted text-[10px] font-medium">S{i + 1}</span>
              <input
                type="number"
                value={ex.repsSeries?.[i] ?? ex.reps ?? 0}
                onChange={(e) => handleRepsSerieChange(i, e.target.value)}
                onFocus={seleccionarAlEnfocar}
                style={{ width: 40 }}
                className={campoInputClass}
              />
            </div>
          ))}
        </div>
      )}

      {/* Inputs de tiempo por serie individual — ej. isométrico que baja de
          50'' a 40'' a medida que avanza la sesión */}
      {!readOnly && tipo === "tiempo" && tiempoPorSerieAbierto && seriesCount > 0 && (
        <div className="dp-bg-faint mt-1 ml-0.5 flex flex-wrap items-center gap-2 rounded-lg px-2 py-1">
          <span className="dp-muted text-[10px] font-medium">Tiempo</span>
          {Array.from({ length: seriesCount }).map((_, i) => (
            <div key={i} className="flex items-center gap-1">
              <span className="dp-muted text-[10px] font-medium">S{i + 1}</span>
              <input
                value={ex.tiempoSeries?.[i] ?? ex.tiempoSerie ?? ""}
                onChange={(e) => handleTiempoSerieChange(i, e.target.value)}
                placeholder="30 seg"
                style={{ width: 56 }}
                className={campoInputClass}
              />
            </div>
          ))}
        </div>
      )}

      {/* Badges de solo lectura para tipo de carga / tiempo (iso) / nota de reps
          (unilateral ya se ve junto a reps). El tiempo lleva aclaración de que
          es duración de ejecución, NO descanso — eso va aparte más abajo. */}
      {readOnly &&
        (ex.tipoCarga ||
          ex.tiempoSerie ||
          tiempoSeriesActivo ||
          ex.notaReps ||
          ex.saltoIniciacion ||
          ex.saltoMovimiento ||
          ex.saltoDireccion ||
          ex.saltoEnfasis) && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-0.5">
          {ex.tipoCarga && (
            <span className="dp-bg-faint dp-body rounded-full px-2 py-0.5 text-[10px] font-medium">
              {ex.tipoCarga}
            </span>
          )}
          {(tiempoSeriesActivo || ex.tiempoSerie) && (
            <span className="dp-bg-faint dp-body rounded-full px-2 py-0.5 text-[10px] font-medium">
              ⏱ Duración del ejercicio: {tiempoTexto}
            </span>
          )}
          {ex.notaReps && (
            <span className="dp-bg-faint dp-body rounded-full px-2 py-0.5 text-[10px] font-medium">
              {ex.notaReps}
            </span>
          )}
          {[ex.saltoIniciacion, ex.saltoMovimiento, ex.saltoDireccion, ex.saltoEnfasis]
            .filter(Boolean)
            .map((v) => (
              <span key={v} className="dp-bg-faint dp-body rounded-full px-2 py-0.5 text-[10px] font-medium">
                {v}
              </span>
            ))}
        </div>
      )}

      {/* RPE / RIR / descanso entre series — en modo lectura (portal del cliente)
          se muestran con la etiqueta completa y solo si tienen valor cargado, para
          que quede claro qué es cada número (antes "Desc. 120" se confundía con
          el campo "Tiempo" de más arriba, que es otra cosa). */}
      {readOnly ? (
        (ex.rpe || ex.rir || ex.tut || ex.descanso) && (
          <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-0.5">
            {ex.rpe && (
              <span className="dp-bg-faint dp-body rounded-full px-2 py-0.5 text-[10px] font-medium">
                RPE {ex.rpe}
              </span>
            )}
            {ex.rir && (
              <span className="dp-bg-faint dp-body rounded-full px-2 py-0.5 text-[10px] font-medium">
                RIR {ex.rir}
              </span>
            )}
            {ex.tut && (
              <span
                className="dp-bg-faint dp-body rounded-full px-2 py-0.5 text-[10px] font-medium"
                title="Tempo de cada repetición: bajada-pausa-subida"
              >
                Tempo {ex.tut}
              </span>
            )}
            {ex.descanso && (
              <span className="dp-bg-faint dp-body rounded-full px-2 py-0.5 text-[10px] font-medium">
                Descanso entre series: {ex.descanso}
              </span>
            )}
          </div>
        )
      ) : (
        <div className="mt-1 flex items-center gap-3 pl-0.5">
          {CAMPOS.map(({ key, label, width, placeholder }) => (
            <div key={key} className="flex items-center gap-1">
              <span className="dp-muted text-[10px] font-medium">{label}</span>
              <input
                value={ex[key] || ""}
                onChange={(e) => onChange({ ...ex, [key]: e.target.value })}
                placeholder={placeholder}
                style={{ width: width ?? 44 }}
                className={campoInputClass}
              />
            </div>
          ))}
        </div>
      )}

      {!readOnly && (
        <div className="mt-1 flex items-center gap-1.5 pl-0.5">
          <input
            value={ex.link || ""}
            onChange={(e) => onChange({ ...ex, link: e.target.value })}
            placeholder="Pega aquí el link del video (o búscalo en YouTube →)"
            className="dp-muted flex-1 border-none bg-transparent text-xs outline-none"
          />
          <button
            type="button"
            onClick={buscarEnYoutube}
            className="dp-text-brand shrink-0 whitespace-nowrap text-[11px] font-medium hover:underline"
          >
            Buscar en YouTube
          </button>
          {embedUrl && (
            <button
              type="button"
              onClick={() => setVideoAbierto((v) => !v)}
              className="dp-text-amber shrink-0 whitespace-nowrap text-[11px] font-medium hover:underline"
            >
              {videoAbierto ? "Ocultar vista previa" : "▶ Vista previa"}
            </button>
          )}
          {puedeGuardar && onSaveToBiblioteca && (
            <button
              type="button"
              onClick={() => onSaveToBiblioteca({ nombre: ex.nombre.trim(), link: ex.link.trim() })}
              className="dp-text-amber shrink-0 whitespace-nowrap text-[11px] font-medium hover:underline"
            >
              {linkCambio ? "↻ Actualizar en biblioteca" : "+ Guardar en biblioteca"}
            </button>
          )}
          {!alternativaAbierta && (
            <button
              type="button"
              onClick={() => setAlternativaAbierta(true)}
              title="Para sugerirle un ejercicio alternativo si este le molesta/duele"
              className="dp-text-amber shrink-0 whitespace-nowrap text-[11px] font-medium hover:underline"
            >
              + Agregar alternativa
            </button>
          )}
        </div>
      )}

      {/* "Si te molesta, probá este" — video alternativo, se ve en el portal
          del cliente junto al principal (no lo reemplaza). */}
      {!readOnly && alternativaAbierta && (
        <div className="mt-1 flex items-center gap-1.5 pl-0.5">
          <span className="dp-muted text-[10px] font-medium whitespace-nowrap">Si molesta, probá:</span>
          <input
            value={ex.linkAlternativo || ""}
            onChange={(e) => onChange({ ...ex, linkAlternativo: e.target.value })}
            placeholder="Link del video alternativo"
            className="dp-muted flex-1 border-none bg-transparent text-xs outline-none"
          />
          {embedUrlAlt && (
            <button
              type="button"
              onClick={() => setVideoAltAbierto((v) => !v)}
              className="dp-text-amber shrink-0 whitespace-nowrap text-[11px] font-medium hover:underline"
            >
              {videoAltAbierto ? "Ocultar vista previa" : "▶ Vista previa"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setAlternativaAbierta(false);
              setVideoAltAbierto(false);
              onChange({ ...ex, linkAlternativo: "" });
            }}
            className="dp-muted hover:dp-alert shrink-0 text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {readOnly && ex.linkAlternativo?.trim() && (
        embedUrlAlt ? (
          <button
            type="button"
            onClick={() => setVideoAltAbierto((v) => !v)}
            className="dp-text-amber mt-0.5 ml-0.5 block text-left text-xs underline decoration-dotted"
          >
            <span aria-hidden>▶</span> ¿Te molesta? Probá esta alternativa
          </button>
        ) : (
          <a
            href={normalizeLink(ex.linkAlternativo)}
            target="_blank"
            rel="noreferrer"
            className="dp-text-amber mt-0.5 ml-0.5 block text-xs underline"
          >
            ¿Te molesta? Probá esta alternativa →
          </a>
        )
      )}

      {allowClientComment ? (
        <div className="dp-bg-faint mt-1 ml-0.5 flex items-center gap-1.5 rounded-lg px-2 py-1">
          <input
            value={ex.comentarioCliente || ""}
            onChange={(e) => onChange({ ...ex, comentarioCliente: e.target.value })}
            placeholder="Deja tu comentario — ej: no pude con 35, tiré 30 / me salieron 7 reps"
            className="dp-ink flex-1 border-none bg-transparent text-xs outline-none"
          />
        </div>
      ) : (
        readOnly &&
        ex.comentarioCliente && (
          <div className="dp-bg-faint mt-1 ml-0.5 flex items-center gap-1.5 rounded-lg px-2 py-1">
            <span className="dp-ink flex-1 text-xs">{ex.comentarioCliente}</span>
          </div>
        )
      )}
    </div>
  );
}
