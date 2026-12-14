"use client";

import { useEffect, useState, useTransition } from "react";
import { calcVolumenBloque } from "@/lib/dipra/calc";
import type { FmsData } from "@/lib/dipra/calc";
import { blockTemplate, nuevosDias, ENFOQUES_PLAN } from "@/lib/dipra/constants";
import type {
  PlanSemana,
  DiaPlan,
  BloquePlan,
  EjercicioPlan,
  EjercicioBiblioteca,
  Sesion,
  CualidadFuerza,
  GrupoMuscular,
  Cita,
  PlantillaRutina,
  NivelPliometria,
} from "@/lib/dipra/types";
import {
  compartirSemana,
  crearSemana,
  guardarSemana,
  setSemanaActiva as marcarSemanaActiva,
  guardarEnBiblioteca,
  crearPlantilla,
  eliminarPlantilla,
  eliminarSemana,
} from "./actions";
import { ExerciseRow, EXERCISE_ROW_GRID_EDITABLE } from "./ExerciseRow";
import { ResumenDia } from "./ResumenDia";
import { BarraDeCarga } from "./BarraDeCarga";
import { ImportarRutinaExcelButton } from "./ImportarRutinaExcelButton";
import { FmsResumenPlan } from "./FmsResumenPlan";
import { SesionesPorDia } from "@/components/SesionesPorDia";
import { ResumenProgramacion } from "./ResumenProgramacion";
import {
  CUALIDADES,
  GRUPOS_MUSCULARES,
  TABLA_INTENSIDAD,
  aplicarDescansoSugerido,
  descansoDisponible,
} from "@/lib/dipra/tablaIntensidad";
import {
  copiarBloquesAlPortapapeles,
  leerBloquesDelPortapapeles,
  clonarBloquesConNuevosIds,
} from "@/lib/dipra/portapapeles";

type Vista = "editar" | "resumen-dia" | "resumen-semana";

// Fecha en que se creó la semana — es lo más cercano a "cuándo arrancamos
// esta semana" que hay para clientes a los que no se les comparte la
// rutina (sin eso no queda ningún registro de fecha), mismo criterio que
// ya usa SesionesPorDia/alertasProgramacion para acotar sesiones a la
// semana vigente.
function formatFechaSemana(iso: string): string {
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? iso.slice(0, 10)
    : d.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "2-digit" }).replace(/\.$/, "");
}

// Texto de solo lectura para el panel "Comparar con" — mismo criterio de
// peso por serie que ExerciseRow (kgTexto), pero sin estado propio porque
// acá nunca se edita, solo se muestra de referencia.
function resumenEjercicioPlan(e: EjercicioPlan): string {
  const repsActivo = (e.repsSeries ?? []).some((r) => Number(r) > 0);
  const repsTexto = repsActivo ? (e.repsSeries ?? []).map((r) => Number(r) || 0).join("/") : String(e.reps ?? 0);
  const base = `${e.series}×${repsTexto}${e.unilateral ? " c/u" : ""}`;

  if (e.cargaTipo === "tiempo") {
    const tiempoActivo = (e.tiempoSeries ?? []).some((t) => t.trim());
    const tiempoTexto = tiempoActivo
      ? (e.tiempoSeries ?? []).filter((t) => t.trim()).join("/")
      : e.tiempoSerie || "—";
    return `${base}×${tiempoTexto}`;
  }
  if (e.cargaTipo === "vueltas") return `${base}×${e.vueltas ?? 0} vueltas`;
  if (e.cargaTipo === "peso_corporal") return `${base} — peso corporal`;
  if (e.cargaTipo === "banda") return `${base} — ${e.tipoCarga || "banda"}`;

  const pesosActivo = (e.pesosSeries ?? []).some((p) => Number(p) > 0);
  const kgTexto = pesosActivo ? (e.pesosSeries ?? []).map((p) => Number(p) || 0).join("/") : String(e.kg ?? 0);
  return `${base}×${kgTexto}kg${e.pesoCadaUno ? " c/u" : ""}`;
}

function nuevoEjercicio(): EjercicioPlan {
  return {
    id: crypto.randomUUID(),
    nombre: "",
    series: 3,
    reps: 10,
    kg: 0,
    link: "",
    rpe: "",
    rir: "",
    tut: "",
    descanso: "",
    comentarioCliente: "",
  };
}

// IDs nuevos en todo el árbol — para "Copiar día" (de otro día de la misma
// semana a este), evita que choquen ids entre el día copiado y el original.
function clonarBloques(bloques: BloquePlan[]): BloquePlan[] {
  return bloques.map((b) => ({
    ...b,
    id: crypto.randomUUID(),
    exercises: b.exercises.map((e) => ({ ...e, id: crypto.randomUUID() })),
  }));
}

// Al clonar una semana (nueva semana o plantilla), el comentario que el
// CLIENTE haya escrito en un ejercicio (ex.comentarioCliente, editable desde
// el portal) no debe arrastrarse — vive pegado al id del ejercicio, y como
// "+ Nueva semana" clona bloques/ejercicios con el MISMO id que la semana
// anterior (ver comentario en crearNuevaSemana), un comentario de una
// semana vieja podía seguir apareciendo en la nueva sin que nadie lo haya
// escrito ahí.
function limpiarComentariosCliente(dias: DiaPlan[]): DiaPlan[] {
  return dias.map((d) => ({
    ...d,
    bloques: d.bloques.map((b) => ({
      ...b,
      exercises: b.exercises.map((e) => ({ ...e, comentarioCliente: "" })),
    })),
  }));
}

/**
 * Pestaña "Plan" del detalle de cliente. Migrado desde PlanTab
 * (dipra-app.jsx líneas 1287-1516).
 *
 * Decisión de persistencia: a diferencia del prototipo (que mutaba el
 * estado local en cada cambio y dejaba la persistencia a otro mecanismo),
 * acá se sigue el patrón ya establecido en FichaForm: los cambios de
 * contenido (mesociclo/objetivo/foco/bloques/ejercicios) se acumulan en
 * estado local y se persisten enteros con "Guardar cambios" — evita
 * disparar un update de todo el jsonb `dias` en cada tecla. Las acciones
 * estructurales (crear semana, cambiar la semana activa) sí se persisten
 * al toque, porque son navegación/alta, no edición de contenido.
 */
export function PlanView({
  clienteId,
  fms,
  nivelPliometriaInicial,
  portalHabilitado,
  semanaActivaId: semanaActivaIdInicial,
  semanasIniciales,
  bibliotecaInicial,
  sesiones,
  citas,
  plantillasIniciales,
}: {
  clienteId: string;
  fms: FmsData | null | undefined;
  nivelPliometriaInicial: NivelPliometria | null;
  // false = cliente que nunca usa el portal (entrena personalizado
  // presencial) — apaga los avisos de "sin compartir"/"el cliente ve otra
  // semana", que no tienen sentido para alguien a quien nunca se le
  // comparte nada.
  portalHabilitado: boolean;
  semanaActivaId: string | null;
  semanasIniciales: PlanSemana[];
  bibliotecaInicial: EjercicioBiblioteca[];
  sesiones: Sesion[];
  citas: Pick<Cita, "fecha" | "hora" | "dia_plan_label">[];
  plantillasIniciales: PlantillaRutina[];
}) {
  const [semanas, setSemanas] = useState<PlanSemana[]>(semanasIniciales);
  // `semanaActivaId` es la semana que se está VIENDO/EDITANDO en esta
  // pantalla — no necesariamente la que el cliente ve en su portal.
  // `clienteVeSemanaId` es esa última: solo cambia con una acción explícita
  // (crear una semana nueva, usar una plantilla, o "Hacer esta la semana
  // activa"). Antes tocar la pestaña de CUALQUIER semana para revisarla ya
  // la volvía la activa para el cliente — mirar una semana vieja de
  // referencia le cambiaba sin querer a Karin qué semana veía en su portal.
  const [semanaActivaId, setSemanaActivaId] = useState<string | null>(
    semanaActivaIdInicial ?? semanasIniciales[0]?.id ?? null
  );
  const [clienteVeSemanaId, setClienteVeSemanaId] = useState<string | null>(
    semanaActivaIdInicial ?? semanasIniciales[0]?.id ?? null
  );
  const [activando, startActivar] = useTransition();
  const [borrando, startBorrar] = useTransition();
  const [diaIdx, setDiaIdx] = useState(0);
  const [diaFuenteCopiaId, setDiaFuenteCopiaId] = useState("");
  const [portapapelesMsg, setPortapapelesMsg] = useState<string | null>(null);
  // "Comparar con" — referencia de solo lectura de cómo quedó la última vez
  // (u otra que elija el profesional) un día con la misma etiqueta, en otra
  // semana. Formato del value: "<semanaId>::<diaLabel>". Se recalcula cada
  // vez que cambia el día activo (ver useEffect más abajo), así que por
  // defecto siempre apunta al día con el mismo label más reciente — el
  // profesional puede después elegir otro desde el desplegable.
  const [compararValue, setCompararValue] = useState("");
  const [vista, setVista] = useState<Vista>("editar");
  const [biblioteca, setBiblioteca] = useState<EjercicioBiblioteca[]>(bibliotecaInicial);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  // Antes "Guardar cambios"/"Compartir rutina" no tenían ningún manejo de
  // error — si el guardado fallaba (ej. payload grande de una rutina
  // importada desde Excel, o un error de red), no pasaba nada visible: el
  // botón volvía a su estado normal y parecía que "no guardaba nada", sin
  // ningún aviso de qué salió mal.
  const [guardarError, setGuardarError] = useState<string | null>(null);

  const [creando, startCrear] = useTransition();
  const [guardando, startGuardar] = useTransition();
  const [compartiendo, startCompartir] = useTransition();
  const [sharedAt, setSharedAt] = useState<number | null>(null);

  // Biblioteca de rutinas: guardar la semana actual como plantilla
  // reutilizable, y cargar una plantilla guardada como punto de partida de
  // una semana nueva (en vez de clonar la semana activa, como hace
  // "+ Nueva semana").
  const [plantillas, setPlantillas] = useState<PlantillaRutina[]>(plantillasIniciales);
  const [mostrarGuardarPlantilla, setMostrarGuardarPlantilla] = useState(false);
  const [tituloPlantilla, setTituloPlantilla] = useState("");
  const [alcancePlantilla, setAlcancePlantilla] = useState<"cliente" | "general">("cliente");
  const [plantillaElegidaId, setPlantillaElegidaId] = useState("");
  const [guardandoPlantilla, startGuardarPlantilla] = useTransition();

  // Agrupado de semanas por mesociclo (para archivar los ciclos ya
  // cumplidos): el mesociclo del último número creado queda siempre
  // abierto; el resto arranca colapsado, pero se puede abrir de a varios a
  // la vez (ej. para comparar 3 o 4 mesociclos juntos). `macrocicloFiltro`
  // además permite mirar solo los mesociclos de un macrociclo puntual.
  const [gruposAbiertos, setGruposAbiertos] = useState<Set<string>>(new Set());
  const [macrocicloFiltro, setMacrocicloFiltro] = useState("");

  const semanaIdx = Math.max(
    0,
    semanas.findIndex((s) => s.id === semanaActivaId)
  );
  const semana = semanas[semanaIdx];
  const dia = semana?.dias[diaIdx];

  // "Comparar con" — opciones de otras semanas para tener de referencia
  // mientras se programa el día activo (series/reps/ejercicios de la
  // última vez que se programó un día con esta misma etiqueta, u otra que
  // elija el profesional). Semana más reciente primero.
  const semanasParaComparar = semana
    ? [...semanas].filter((s) => s.id !== semana.id).sort((a, b) => b.numero - a.numero)
    : [];

  // Mesociclos disponibles para filtrar por macrociclo — solo se muestra el
  // selector si alguna semana ya tiene un macrociclo puesto.
  const macrociclosDisponibles = Array.from(
    new Set(semanas.map((s) => s.macrociclo).filter((m) => m))
  ).sort();

  // Semanas agrupadas por mesociclo (nombre exacto, igual criterio que
  // semanaEnMesociclo más abajo), cada grupo ordenado por numero — así
  // "Semana 1" vuelve a arrancar en cada mesociclo nuevo en vez de seguir
  // contando para siempre.
  const gruposMesociclo = (() => {
    const mapa = new Map<string, PlanSemana[]>();
    semanas.forEach((s) => {
      const lista = mapa.get(s.mesociclo) ?? [];
      lista.push(s);
      mapa.set(s.mesociclo, lista);
    });
    return Array.from(mapa.entries())
      .map(([mesociclo, lista]) => {
        const ordenadas = [...lista].sort((a, b) => a.numero - b.numero);
        return { mesociclo, macrociclo: ordenadas[0]?.macrociclo ?? "", semanas: ordenadas };
      })
      .sort((a, b) => a.semanas[0].numero - b.semanas[0].numero);
  })();
  const numeroMaxGlobal = semanas.length > 0 ? Math.max(...semanas.map((s) => s.numero)) : 0;
  // El mesociclo del último número creado queda siempre abierto — los demás
  // arrancan "archivados" (colapsados) y se abren a mano.
  const mesocicloActualKey =
    gruposMesociclo.find((g) => g.semanas.some((s) => s.numero === numeroMaxGlobal))?.mesociclo ?? "";
  const gruposVisibles = macrocicloFiltro
    ? gruposMesociclo.filter((g) => g.macrociclo === macrocicloFiltro)
    : gruposMesociclo;

  const toggleGrupoAbierto = (key: string) => {
    setGruposAbiertos((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  function valorComparar(semanaId: string, diaLabel: string) {
    return `${semanaId}::${diaLabel}`;
  }

  // Se recalcula cada vez que cambia el día activo, así por defecto siempre
  // apunta al día con la misma etiqueta más reciente de una semana
  // anterior — el profesional puede elegir otro desde el desplegable de
  // abajo sin que esto se lo pise mientras siga mirando el mismo día.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!dia || !semana) {
      setCompararValue("");
      return;
    }
    const anterior = semanasParaComparar.find(
      (s) => s.numero < semana.numero && s.dias.some((d) => d.label === dia.label)
    );
    const match = anterior?.dias.find((d) => d.label === dia.label);
    setCompararValue(anterior && match ? valorComparar(anterior.id, match.label) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dia?.id]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const [compararSemanaId, compararDiaLabel] = compararValue.split("::");
  const semanaComparar = semanas.find((s) => s.id === compararSemanaId);
  const diaComparar = semanaComparar?.dias.find((d) => d.label === compararDiaLabel);

  // Posición de la semana actual dentro de su mesociclo (por nombre) — para
  // la cuenta regresiva de fin de ciclo. Cuenta solo semanas con el mismo
  // nombre de mesociclo, en el orden en que quedaron creadas.
  const semanasDelMesociclo = semana ? semanas.filter((s) => s.mesociclo === semana.mesociclo) : [];
  const semanaEnMesociclo = semana ? semanasDelMesociclo.findIndex((s) => s.id === semana.id) + 1 : 0;
  const cicloCompleto = semana ? semanaEnMesociclo >= semana.duracion_semanas : false;
  const enfoqueEsPreset = semana ? (ENFOQUES_PLAN as readonly string[]).includes(semana.objetivo) : true;

  const updateSemana = (next: PlanSemana) => {
    setSemanas((prev) => prev.map((s) => (s.id === next.id ? next : s)));
  };

  // Aplica un cambio sobre la semana ACTIVA calculándolo SIEMPRE a partir
  // del estado más reciente (nunca desde la variable `semana` del closure
  // de este render) — con una rutina grande (ej. importada desde Excel,
  // con muchísimos campos) dos ediciones casi seguidas (tipear rápido en
  // varios ejercicios) pueden caer en el mismo ciclo de React antes de
  // volver a renderizar: si la segunda partía de una copia vieja de
  // `semana`, pisaba el resultado de la primera y esa edición se perdía.
  // Usar el callback de setSemanas evita eso: cada actualización parte de
  // lo que haya quedado después de la anterior, nunca de una foto vieja.
  const actualizarSemanaActiva = (transform: (semana: PlanSemana) => PlanSemana) => {
    if (!semanaActivaId) return;
    setSemanas((prev) => prev.map((s) => (s.id === semanaActivaId ? transform(s) : s)));
  };

  const updateDia = (transform: (dia: DiaPlan) => DiaPlan) => {
    actualizarSemanaActiva((s) => ({
      ...s,
      dias: s.dias.map((d, i) => (i === diaIdx ? transform(d) : d)),
    }));
  };

  // Clona la semana activa como punto de partida (mismo comportamiento que
  // agregarSemana en el prototipo: solo se regeneran los ids de los días,
  // bloques y ejercicios se clonan tal cual). Si todavía no hay ninguna
  // semana, arranca desde la plantilla en blanco de nuevosDias().
  const crearNuevaSemana = () => {
    const id = crypto.randomUUID();
    const numero = semanas.length + 1;
    const mesociclo = semana?.mesociclo ?? "";
    const macrociclo = semana?.macrociclo ?? "";
    const objetivo = semana?.objetivo ?? "";
    const duracion_semanas = semana?.duracion_semanas ?? 6;
    const dias: DiaPlan[] = semana
      ? limpiarComentariosCliente(structuredClone(semana.dias).map((d: DiaPlan) => ({ ...d, id: crypto.randomUUID() })))
      : nuevosDias();

    startCrear(async () => {
      // El comentario es específico de cada semana (qué cambió y por qué
      // en ESA semana) — a diferencia de mesociclo/objetivo, no tiene
      // sentido heredarlo de la anterior, así que arranca vacío.
      const creada = await crearSemana(clienteId, {
        id,
        numero,
        mesociclo,
        macrociclo,
        objetivo,
        duracion_semanas,
        comentario: "",
        dias,
      });
      setSemanas((prev) => [...prev, creada]);
      setSemanaActivaId(creada.id);
      // crearSemana ya la activó server-side — se refleja acá también.
      setClienteVeSemanaId(creada.id);
      setDiaIdx(0);
      setVista("editar");
    });
  };

  // Abre el panel de guardado con un título ya sugerido (mesociclo/objetivo
  // de la semana actual) — el título es obligatorio para guardar, así toda
  // plantilla queda identificable en la biblioteca.
  const abrirGuardarPlantilla = () => {
    if (!semana) return;
    setTituloPlantilla([semana.objetivo, semana.mesociclo].filter(Boolean).join(" · "));
    setAlcancePlantilla("cliente");
    setMostrarGuardarPlantilla(true);
  };

  const guardarComoPlantilla = () => {
    if (!semana || !tituloPlantilla.trim()) return;
    startGuardarPlantilla(async () => {
      const creada = await crearPlantilla(clienteId, alcancePlantilla === "general" ? null : clienteId, {
        titulo: tituloPlantilla.trim(),
        mesociclo: semana.mesociclo,
        objetivo: semana.objetivo,
        dias: structuredClone(semana.dias),
      });
      setPlantillas((prev) => [creada, ...prev]);
      setMostrarGuardarPlantilla(false);
      setTituloPlantilla("");
    });
  };

  const borrarPlantilla = (id: string) => {
    if (!window.confirm("¿Eliminar esta plantilla de la biblioteca de rutinas?")) return;
    setPlantillas((prev) => prev.filter((p) => p.id !== id));
    void eliminarPlantilla(clienteId, id);
  };

  // Crea una semana nueva a partir de una plantilla de la biblioteca (en vez
  // de clonar la semana activa, como hace crearNuevaSemana) — regenera
  // todos los ids (día, bloques, ejercicios) porque una plantilla se reusa
  // muchas veces, a diferencia del clon puntual de la semana activa.
  const usarPlantilla = () => {
    const plantilla = plantillas.find((p) => p.id === plantillaElegidaId);
    if (!plantilla) return;
    const id = crypto.randomUUID();
    const numero = semanas.length + 1;
    const dias: DiaPlan[] = limpiarComentariosCliente(
      structuredClone(plantilla.dias).map((d: DiaPlan) => ({
        ...d,
        id: crypto.randomUUID(),
        bloques: clonarBloques(d.bloques),
      }))
    );

    startCrear(async () => {
      const creada = await crearSemana(clienteId, {
        id,
        numero,
        mesociclo: plantilla.mesociclo,
        // La plantilla no guarda macrociclo (es contenido reusable, no un
        // momento puntual del cliente) — se hereda de la semana activa.
        macrociclo: semana?.macrociclo ?? "",
        objetivo: plantilla.objetivo,
        duracion_semanas: semana?.duracion_semanas ?? 6,
        comentario: "",
        dias,
      });
      setSemanas((prev) => [...prev, creada]);
      setSemanaActivaId(creada.id);
      setClienteVeSemanaId(creada.id);
      setDiaIdx(0);
      setVista("editar");
      setPlantillaElegidaId("");
    });
  };

  // Solo cambia qué semana se está VIENDO en esta pantalla — ya no activa
  // nada server-side por sí sola (ver nota junto a clienteVeSemanaId).
  const seleccionarSemana = (id: string) => {
    setSemanaActivaId(id);
    setDiaIdx(0);
  };

  // Acción explícita para que el cliente pase a ver ESTA semana en su
  // portal — antes esto pasaba solo con tocar la pestaña de la semana.
  const activarParaCliente = (id: string) => {
    setGuardarError(null);
    startActivar(async () => {
      const r = await marcarSemanaActiva(clienteId, id);
      if (!r.ok) {
        setGuardarError(r.error);
        return;
      }
      setClienteVeSemanaId(id);
    });
  };

  // Borra una semana (ej. quedó una vacía por un corrimiento de numeración)
  // y renumera el resto 1..N para no dejar huecos — ver eliminarSemana en
  // actions.ts, que hace lo mismo server-side.
  const borrarSemana = (id: string) => {
    const target = semanas.find((s) => s.id === id);
    if (!target) return;
    if (!window.confirm(`¿Eliminar Semana ${target.numero}${target.mesociclo ? ` (${target.mesociclo})` : ""}? Se van a perder todos sus días, bloques y ejercicios planificados.`)) {
      return;
    }
    startBorrar(async () => {
      await eliminarSemana(clienteId, id);
      const restantes = semanas
        .filter((s) => s.id !== id)
        .sort((a, b) => a.numero - b.numero)
        .map((s, i) => ({ ...s, numero: i + 1 }));
      setSemanas(restantes);
      if (semanaActivaId === id) {
        setSemanaActivaId(restantes[0]?.id ?? null);
        setDiaIdx(0);
      }
      if (clienteVeSemanaId === id) {
        setClienteVeSemanaId(restantes[restantes.length - 1]?.id ?? null);
      }
    });
  };

  const guardarCambios = () => {
    if (!semana) return;
    setGuardarError(null);
    startGuardar(async () => {
      const r = await guardarSemana(clienteId, semana.id, {
        mesociclo: semana.mesociclo,
        macrociclo: semana.macrociclo,
        objetivo: semana.objetivo,
        duracion_semanas: semana.duracion_semanas,
        comentario: semana.comentario,
        dias: semana.dias,
      });
      if (!r.ok) {
        setGuardarError(r.error);
        return;
      }
      updateSemana({ ...semana, cambios_sin_compartir: true });
      setSavedAt(Date.now());
    });
  };

  // "Compartir rutina": recién acá el cliente pasa a ver esto en su portal
  // (hasta entonces, sigue viendo la última versión compartida).
  // Comparte lo que está EN PANTALLA en este momento — antes publicaba
  // `dias` tal como estaba guardado en la base (compartirSemana lee la
  // columna directo), así que si había ediciones todavía no guardadas con
  // "Guardar cambios", "Compartir rutina" las dejaba afuera sin avisar: el
  // cliente seguía viendo la versión anterior aunque el profesional ya
  // hubiera tocado "Compartir". Ahora guarda primero, siempre.
  //
  // BUG que le pasó a Karin: compartir una semana que el profesional está
  // viendo/editando pero que NO es la semana activa del cliente (ver nota
  // de clienteVeSemanaId) dejaba el banner de "esto no es lo que ve tu
  // cliente" como único aviso — fácil de pasar por alto, y el profesional
  // se iba pensando que ya estaba compartido cuando el cliente seguía
  // viendo otra semana entera. "Compartir" ahora SIEMPRE deja esta semana
  // como la que ve el cliente, así no hay forma de que quede "compartida"
  // sin ser la que el cliente realmente ve.
  const compartirRutina = () => {
    if (!semana) return;
    setGuardarError(null);
    startCompartir(async () => {
      const rGuardar = await guardarSemana(clienteId, semana.id, {
        mesociclo: semana.mesociclo,
        macrociclo: semana.macrociclo,
        objetivo: semana.objetivo,
        duracion_semanas: semana.duracion_semanas,
        comentario: semana.comentario,
        dias: semana.dias,
      });
      if (!rGuardar.ok) {
        setGuardarError(rGuardar.error);
        return;
      }
      const rCompartir = await compartirSemana(clienteId, semana.id);
      if (!rCompartir.ok) {
        setGuardarError(rCompartir.error);
        return;
      }
      if (clienteVeSemanaId !== semana.id) {
        const rActivar = await marcarSemanaActiva(clienteId, semana.id);
        if (!rActivar.ok) {
          setGuardarError(rActivar.error);
          return;
        }
        setClienteVeSemanaId(semana.id);
      }
      updateSemana({ ...semana, dias_publicado: semana.dias, cambios_sin_compartir: false });
      setSharedAt(Date.now());
    });
  };

  const guardarEjercicioEnBiblioteca = async (ex: { nombre: string; link: string }) => {
    // guardarEnBiblioteca ya actualiza en la base la fila existente en vez
    // de duplicarla (match por nombre) — pero acá había que REEMPLAZAR la
    // entrada local, no sumarla siempre: si no, cada clic en "Actualizar en
    // biblioteca" agregaba otra copia a esta lista en memoria (sin tocar la
    // base), y el desplegable de autocompletado terminaba mostrando el
    // mismo ejercicio repetido varias veces.
    const creado = await guardarEnBiblioteca(ex.nombre, ex.link);
    setBiblioteca((prev) =>
      [...prev.filter((b) => b.id !== creado.id), creado].sort((a, b) => a.nombre.localeCompare(b.nombre))
    );
  };

  const addExercise = (bIdx: number) => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      const bloque = nextDia.bloques[bIdx];
      // "Tiempo" (tiempoSerie) es trabajo isométrico/por tiempo, no una
      // medida de intensidad — nunca se autocompleta, queda siempre vacío
      // hasta que el profesional lo cargue a mano si corresponde.
      const ex = nuevoEjercicio();
      bloque.exercises.push(ex);
      return nextDia;
    });
  };
  const changeExercise = (bIdx: number, eIdx: number, nextEx: EjercicioPlan) => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      nextDia.bloques[bIdx].exercises[eIdx] = nextEx;
      return nextDia;
    });
  };
  const removeExercise = (bIdx: number, eIdx: number) => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      nextDia.bloques[bIdx].exercises.splice(eIdx, 1);
      return nextDia;
    });
  };
  const addBloque = () => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      nextDia.bloques.push({ id: crypto.randomUUID(), title: "Nuevo bloque", exercises: [] });
      return nextDia;
    });
  };
  const insertBloqueAfter = (bIdx: number) => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      nextDia.bloques.splice(bIdx + 1, 0, { id: crypto.randomUUID(), title: "Nuevo bloque", exercises: [] });
      return nextDia;
    });
  };
  const renameBloque = (bIdx: number, title: string) => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      // Grupo muscular y cualidad se asignan solo a mano (selectores de al
      // lado) — no se adivinan del título, para que la sugerencia semanal
      // de sets solo cuente bloques que el profesional describió
      // explícitamente.
      nextDia.bloques[bIdx].title = title;
      return nextDia;
    });
  };
  const removeBloque = (bIdx: number) => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      nextDia.bloques.splice(bIdx, 1);
      return nextDia;
    });
  };
  // Mismo criterio que moverDia — reordena dos bloques adyacentes del día
  // (ej. el 5to quedaría mejor como 2do) sin tener que recrearlos.
  const moverBloque = (bIdx: number, delta: -1 | 1) => {
    if (!dia) return;
    const destino = bIdx + delta;
    if (destino < 0 || destino >= dia.bloques.length) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      [nextDia.bloques[bIdx], nextDia.bloques[destino]] = [nextDia.bloques[destino], nextDia.bloques[bIdx]];
      return nextDia;
    });
  };
  const setBloqueCualidad = (bIdx: number, cualidad: CualidadFuerza | "") => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      nextDia.bloques[bIdx].cualidad = cualidad || undefined;
      return nextDia;
    });
  };
  const setBloqueGrupoMuscular = (bIdx: number, grupoMuscular: GrupoMuscular | "") => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      nextDia.bloques[bIdx].grupoMuscular = grupoMuscular || undefined;
      return nextDia;
    });
  };
  const aplicarDescanso = (bIdx: number) => {
    if (!dia) return;
    updateDia((dia) => {
      const nextDia = structuredClone(dia);
      nextDia.bloques[bIdx] = aplicarDescansoSugerido(nextDia.bloques[bIdx]);
      return nextDia;
    });
  };

  // Días agregables/eliminables sobre la semana ACTIVA que se está editando
  // (no confundir con nuevosDias(), que solo se usa para la plantilla fija
  // de 4 días al crear la primera semana / clonar una semana nueva). El
  // label autogenerado es editable después vía renameDia.
  const addDia = () => {
    if (!semana) return;
    let nuevaLongitud = 0;
    actualizarSemanaActiva((s) => {
      // El número sugerido es el primer "Día N" libre, no `dias.length + 1`
      // — si se borró "Día 1" y quedan 3 días, length+1 ofrecía "Día 4"
      // (que ya existe) en vez de reaparecer "Día 1".
      const usados = new Set(
        s.dias.map((d) => Number(d.label.match(/^Día (\d+)$/)?.[1])).filter((n) => !Number.isNaN(n))
      );
      let numero = 1;
      while (usados.has(numero)) numero++;
      const nextDias: DiaPlan[] = [
        ...s.dias,
        { id: crypto.randomUUID(), label: `Día ${numero}`, foco: "", bloques: blockTemplate() },
      ];
      nuevaLongitud = nextDias.length;
      return { ...s, dias: nextDias };
    });
    setDiaIdx(nuevaLongitud - 1);
  };
  const removeDia = (idx: number) => {
    if (!semana || semana.dias.length <= 1) return;
    const target = semana.dias[idx];
    const ok = window.confirm(
      `¿Eliminar "${target.label}"? Se van a perder todos sus bloques y ejercicios.`
    );
    if (!ok) return;
    let nuevaLongitud = 0;
    actualizarSemanaActiva((s) => {
      const nextDias = s.dias.filter((_, i) => i !== idx);
      nuevaLongitud = nextDias.length;
      return { ...s, dias: nextDias };
    });
    setDiaIdx((prev) => Math.min(prev, nuevaLongitud - 1));
  };
  const renameDia = (idx: number, label: string) => {
    if (!semana) return;
    actualizarSemanaActiva((s) => ({ ...s, dias: s.dias.map((d, i) => (i === idx ? { ...d, label } : d)) }));
  };

  // Reordena dos días adyacentes (cambia su posición, cada uno se lleva su
  // propio nombre y contenido) — antes la única forma de "intercambiar" dos
  // días era "Copiar día", que pisa el destino y no mueve nada: terminabas
  // con dos días iguales y tenías que rehacer todo a mano.
  const moverDia = (idx: number, delta: -1 | 1) => {
    if (!semana) return;
    const destino = idx + delta;
    if (destino < 0 || destino >= semana.dias.length) return;
    actualizarSemanaActiva((s) => {
      const nextDias = [...s.dias];
      [nextDias[idx], nextDias[destino]] = [nextDias[destino], nextDias[idx]];
      return { ...s, dias: nextDias };
    });
    setDiaIdx(destino);
  };

  // Copia los bloques de otro día de la MISMA semana sobre el día actual —
  // ej. planificaste el día 1, te equivocaste en el día 2 y no querés
  // volver a armarlo de cero. Pisa los bloques del día actual (con confirm
  // si ya tenía algo cargado); el nombre/foco del día actual no se tocan.
  const copiarDiaDentroDeSemana = () => {
    if (!dia || !semana) return;
    const fuente = semana.dias.find((d) => d.id === diaFuenteCopiaId);
    if (!fuente) return;
    const teniaContenido = dia.bloques.some((b) => b.exercises.length > 0);
    if (teniaContenido && !window.confirm(`¿Reemplazar los bloques de "${dia.label}" por los de "${fuente.label}"?`)) {
      return;
    }
    updateDia((dia) => ({ ...dia, bloques: clonarBloques(fuente.bloques) }));
    setDiaFuenteCopiaId("");
  };

  // Copiar/pegar un día vía portapapeles — a diferencia de
  // copiarDiaDentroDeSemana (que copia de otro día de la MISMA semana), esto
  // funciona entre clientes distintos y entre secciones (Plan, Sesiones,
  // Tareas, Grupos), porque el portapapeles del sistema no depende de en qué
  // cliente/pestaña esté parado el profesional.
  const copiarDiaAlPortapapeles = async () => {
    if (!dia) return;
    const ok = await copiarBloquesAlPortapapeles(dia.bloques);
    setPortapapelesMsg(ok ? "✓ Día copiado" : "No se pudo copiar.");
  };

  const pegarDiaDelPortapapeles = async () => {
    if (!dia) return;
    const bloques = await leerBloquesDelPortapapeles();
    if (!bloques) {
      setPortapapelesMsg("No hay ningún día copiado en el portapapeles.");
      return;
    }
    const teniaContenido = dia.bloques.some((b) => b.exercises.length > 0);
    if (teniaContenido && !window.confirm(`¿Reemplazar los bloques de "${dia.label}" por los copiados?`)) {
      return;
    }
    updateDia((d) => ({ ...d, bloques: clonarBloquesConNuevosIds(bloques) }));
    setPortapapelesMsg("✓ Día pegado");
  };

  if (!semana) {
    return (
      <div className="flex flex-col gap-5">
        <FmsResumenPlan fms={fms} />
        <div className="dp-surface flex flex-col items-center gap-3 rounded-2xl p-10 text-center shadow-sm">
          <p className="dp-body text-sm">Este cliente todavía no tiene ninguna semana de plan cargada.</p>
          <button
            type="button"
            onClick={crearNuevaSemana}
            disabled={creando}
            className="dp-bg-brand rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {creando ? "Creando…" : "Crear primera semana"}
          </button>
          <ImportarRutinaExcelButton
            clienteId={clienteId}
            onImportado={(nuevas, activaId) => {
              setSemanas((prev) => [...prev, ...nuevas]);
              setSemanaActivaId(activaId);
            }}
          />
          {plantillas.length > 0 && (
            <>
              <p className="dp-muted text-xs">o empezá de una plantilla de la biblioteca de rutinas</p>
              <div className="flex items-center gap-2">
                <select
                  value={plantillaElegidaId}
                  onChange={(e) => setPlantillaElegidaId(e.target.value)}
                  className="rounded-lg border border-black/10 px-2 py-1.5 text-sm outline-none focus:dp-border-brand"
                >
                  <option value="">Elegí una plantilla…</option>
                  {plantillas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.titulo}
                      {p.cliente_id ? "" : " (general)"}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={usarPlantilla}
                  disabled={!plantillaElegidaId || creando}
                  className="dp-text-brand rounded-lg border border-dashed border-black/15 px-2.5 py-1.5 text-xs font-medium disabled:opacity-40"
                >
                  Usar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <FmsResumenPlan fms={fms} />

      {portalHabilitado && semana.id !== clienteVeSemanaId && (
        <div className="dp-bg-faint flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3">
          <p className="dp-body text-sm">
            👁 Estás viendo Semana {semana.numero}
            {semana.mesociclo && ` (${semana.mesociclo})`} — el cliente sigue viendo otra semana en su portal. Si
            tocás &quot;Compartir&quot;, esta pasa a ser la que ve.
          </p>
          <button
            type="button"
            onClick={() => activarParaCliente(semana.id)}
            disabled={activando}
            className="dp-bg-brand shrink-0 rounded-lg px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            {activando ? "Activando…" : "Hacer esta la semana activa"}
          </button>
        </div>
      )}

      {portalHabilitado && semana.cambios_sin_compartir && (
        <div className="dp-bg-amber-soft flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3">
          <p className="dp-text-amber text-sm font-medium">
            ⚠ El cliente todavía NO ve esta versión de Semana {semana.numero}
            {semana.mesociclo && ` (${semana.mesociclo})`} — compartila cuando esté lista.
          </p>
          <button
            type="button"
            onClick={compartirRutina}
            disabled={compartiendo}
            className="dp-bg-ink shrink-0 rounded-lg px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            {compartiendo ? "Compartiendo…" : "Compartir ahora"}
          </button>
        </div>
      )}

      <datalist id="biblioteca-datalist">
        {biblioteca.map((b) => (
          <option key={b.id} value={b.nombre} />
        ))}
      </datalist>

      <p className="dp-bg-faint dp-muted rounded-xl px-3 py-2 text-xs">
        💡 Recordá dejar al menos 24-48h entre días de entrenamiento que trabajen los mismos grupos
        musculares.
      </p>

      <div className="dp-surface dp-card-accent dp-border-brand rounded-2xl p-5 shadow-sm">
        <p className="dp-eyebrow dp-text-brand mb-1">Rutina semanal</p>

        {macrociclosDisponibles.length > 0 && (
          <div className="mb-2 flex items-center gap-2">
            <span className="dp-muted text-xs">Macrociclo:</span>
            <select
              value={macrocicloFiltro}
              onChange={(e) => setMacrocicloFiltro(e.target.value)}
              className="rounded-lg border border-black/10 px-2 py-1 text-xs outline-none focus:dp-border-brand"
            >
              <option value="">Todos</option>
              {macrociclosDisponibles.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="mb-3 flex flex-col gap-1.5">
          {gruposVisibles.map((grupo) => {
            const esActual = grupo.mesociclo === mesocicloActualKey;
            const abierto = esActual || gruposAbiertos.has(grupo.mesociclo);
            return (
              <div key={grupo.mesociclo || "__sin-mesociclo"}>
                {!esActual && (
                  <button
                    type="button"
                    onClick={() => toggleGrupoAbierto(grupo.mesociclo)}
                    className="dp-muted mb-1 flex items-center gap-1 text-xs font-medium hover:dp-text-brand"
                  >
                    <span>{abierto ? "▾" : "▸"}</span>
                    {grupo.macrociclo && `${grupo.macrociclo} · `}
                    {grupo.mesociclo || "Sin mesociclo"}
                    <span className="dp-muted font-normal">
                      ({grupo.semanas.length} sem. archivadas{!abierto ? " — ver" : ""})
                    </span>
                  </button>
                )}
                {abierto && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {esActual && (grupo.macrociclo || grupo.mesociclo) && (
                      <span className="dp-muted text-xs font-medium">
                        {grupo.macrociclo && `${grupo.macrociclo} · `}
                        {grupo.mesociclo || "Mesociclo actual"}:
                      </span>
                    )}
                    {grupo.semanas.map((s, i) => (
                      <div
                        key={s.id}
                        className={`flex items-center gap-0.5 rounded-lg ${s.id === semana.id ? "dp-bg-brand" : "dp-bg-faint"}`}
                      >
                        <button
                          type="button"
                          onClick={() => seleccionarSemana(s.id)}
                          title={`${s.id === clienteVeSemanaId ? `Semana ${i + 1} — el cliente ve esta` : `Semana ${i + 1}`} · desde ${formatFechaSemana(s.created_at)}`}
                          className={`rounded-lg py-1 pl-2.5 text-xs font-medium transition-colors ${
                            s.id === semana.id ? "text-white" : "dp-body"
                          } ${semanas.length > 1 ? "pr-1" : "pr-2.5"}`}
                        >
                          {s.id === clienteVeSemanaId && "👁 "}
                          Semana {i + 1}
                          {s.objetivo && ` · ${s.objetivo}`}
                        </button>
                        {semanas.length > 1 && (
                          <button
                            type="button"
                            onClick={() => borrarSemana(s.id)}
                            disabled={borrando}
                            title="Eliminar semana"
                            className={`pr-2 text-xs disabled:opacity-40 ${s.id === semana.id ? "text-white/70 hover:text-white" : "dp-muted hover:dp-alert"}`}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={crearNuevaSemana}
            disabled={creando}
            className="dp-text-brand rounded-lg border border-dashed border-black/15 px-2.5 py-1 text-xs font-medium disabled:opacity-50"
          >
            + {creando ? "Creando…" : "Nueva semana"}
          </button>
          <ImportarRutinaExcelButton
            clienteId={clienteId}
            onImportado={(nuevas, activaId) => {
              setSemanas((prev) => [...prev, ...nuevas]);
              setSemanaActivaId(activaId);
            }}
          />
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={abrirGuardarPlantilla}
            className="dp-text-brand rounded-lg border border-dashed border-black/15 px-2.5 py-1 text-xs font-medium"
          >
            💾 Guardar como plantilla
          </button>
          {plantillas.length > 0 && (
            <>
              <select
                value={plantillaElegidaId}
                onChange={(e) => setPlantillaElegidaId(e.target.value)}
                className="rounded-lg border border-black/10 px-1.5 py-1 text-xs outline-none focus:dp-border-brand"
              >
                <option value="">Cargar plantilla en una semana nueva…</option>
                {plantillas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.titulo}
                    {p.cliente_id ? "" : " (general)"}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={usarPlantilla}
                disabled={!plantillaElegidaId || creando}
                className="dp-text-brand rounded-lg border border-dashed border-black/15 px-2.5 py-1 text-xs font-medium disabled:opacity-40"
              >
                Usar
              </button>
              {plantillaElegidaId && (
                <button
                  type="button"
                  onClick={() => borrarPlantilla(plantillaElegidaId)}
                  title="Eliminar esta plantilla de la biblioteca"
                  className="dp-alert text-xs hover:underline"
                >
                  ✕
                </button>
              )}
            </>
          )}
        </div>

        {mostrarGuardarPlantilla && (
          <div className="dp-bg-faint mb-4 flex flex-col gap-2 rounded-lg p-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="dp-body font-medium">Título de la plantilla (obligatorio)</span>
              <input
                value={tituloPlantilla}
                onChange={(e) => setTituloPlantilla(e.target.value)}
                placeholder="Ej. Fuerza máxima, Adaptación, Hipertrofia base…"
                autoFocus
                className="rounded-lg border border-black/10 px-3 py-1.5 text-sm outline-none focus:dp-border-brand"
              />
            </label>
            <div className="flex items-center gap-4 text-sm">
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  checked={alcancePlantilla === "cliente"}
                  onChange={() => setAlcancePlantilla("cliente")}
                />
                Solo para este cliente
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  checked={alcancePlantilla === "general"}
                  onChange={() => setAlcancePlantilla("general")}
                />
                General (disponible para todos)
              </label>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={guardarComoPlantilla}
                disabled={!tituloPlantilla.trim() || guardandoPlantilla}
                className="dp-bg-brand w-fit rounded-lg px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                {guardandoPlantilla ? "Guardando…" : "Guardar plantilla"}
              </button>
              <button
                type="button"
                onClick={() => setMostrarGuardarPlantilla(false)}
                className="dp-muted text-xs"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        <div className="mb-2 grid grid-cols-3 gap-4">
          <input
            value={semana.macrociclo || ""}
            onChange={(e) => {
              const valor = e.target.value;
              actualizarSemanaActiva((s) => ({ ...s, macrociclo: valor }));
            }}
            placeholder="Macrociclo (ej. Pretemporada)"
            className="rounded-lg border border-black/10 px-3 py-1.5 text-sm outline-none focus:dp-border-brand"
          />
          <input
            value={semana.mesociclo || ""}
            onChange={(e) => {
              const valor = e.target.value;
              actualizarSemanaActiva((s) => ({ ...s, mesociclo: valor }));
            }}
            placeholder="Mesociclo (ej. Mesociclo 5)"
            className="rounded-lg border border-black/10 px-3 py-1.5 text-sm outline-none focus:dp-border-brand"
          />
          <label className="flex items-center gap-2 text-sm">
            <span className="dp-muted shrink-0 text-xs">Duración del ciclo</span>
            <input
              type="number"
              min={1}
              value={semana.duracion_semanas}
              onChange={(e) => {
                const valor = Number(e.target.value) || 1;
                actualizarSemanaActiva((s) => ({ ...s, duracion_semanas: valor }));
              }}
              className="w-16 rounded-lg border border-black/10 px-2 py-1.5 text-sm outline-none focus:dp-border-brand"
            />
            <span className="dp-muted text-xs">semanas (sugerido 5-8)</span>
          </label>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-4">
          <select
            value={enfoqueEsPreset ? semana.objetivo || "" : "Otro"}
            onChange={(e) => {
              const valor = e.target.value === "Otro" ? "" : e.target.value;
              actualizarSemanaActiva((s) => ({ ...s, objetivo: valor }));
            }}
            className="rounded-lg border border-black/10 px-3 py-1.5 text-sm outline-none focus:dp-border-brand"
          >
            <option value="">Enfoque de la fase…</option>
            {ENFOQUES_PLAN.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
            <option value="Otro">Otro (especificar)</option>
          </select>
          {!enfoqueEsPreset && (
            <input
              value={semana.objetivo || ""}
              onChange={(e) => {
                const valor = e.target.value;
                actualizarSemanaActiva((s) => ({ ...s, objetivo: valor }));
              }}
              placeholder="Especificá el enfoque de la fase"
              autoFocus
              className="rounded-lg border border-black/10 px-3 py-1.5 text-sm outline-none focus:dp-border-brand"
            />
          )}
        </div>

        <textarea
          value={semana.comentario}
          onChange={(e) => {
            const valor = e.target.value;
            actualizarSemanaActiva((s) => ({ ...s, comentario: valor }));
          }}
          rows={3}
          placeholder="Comentario para el cliente (ej. qué cambió esta semana y por qué, según lo hablado) — se ve en su portal"
          className="mb-4 w-full rounded-lg border border-black/10 px-3 py-1.5 text-sm outline-none focus:dp-border-brand"
        />

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="dp-bg-faint dp-body rounded-lg px-2.5 py-1 text-xs font-medium">
            Semana {semanaEnMesociclo} de {semana.duracion_semanas}
            {semana.mesociclo && ` — ${semana.mesociclo}`}
          </span>
          <span
            className="dp-muted rounded-lg px-2.5 py-1 text-xs font-medium"
            title="Fecha en que se creó esta semana en la app"
          >
            📅 Desde {formatFechaSemana(semana.created_at)}
          </span>
          {cicloCompleto && (
            <span className="dp-bg-amber-soft dp-text-amber rounded-lg px-2.5 py-1 text-xs font-medium">
              ⏳ Este ciclo ya cumplió su duración sugerida — al armar la próxima semana, elegí si corresponde
              un enfoque nuevo.
            </span>
          )}
        </div>

        <h3 className="dp-ink mb-1 font-semibold">Carga semanal</h3>
        <BarraDeCarga dias={semana.dias} />
      </div>

      <div className="flex items-center gap-1.5">
        {(
          [
            { id: "editar", label: "Editar" },
            { id: "resumen-dia", label: "Resumen del día" },
            { id: "resumen-semana", label: "Resumen de la semana" },
          ] as const
        ).map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setVista(v.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              vista === v.id ? "dp-bg-brand text-white" : "dp-bg-faint dp-body"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {vista === "resumen-semana" ? (
        <div className="flex gap-4 overflow-x-auto pb-2">
          {semana.dias.map((d) => (
            <div key={d.id} className="w-72 shrink-0">
              <ResumenDia dia={d} />
            </div>
          ))}
        </div>
      ) : vista === "resumen-dia" ? (
        <>
          <div className="flex gap-1.5">
            {semana.dias.map((d, i) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDiaIdx(i)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  i === diaIdx ? "dp-bg-ink text-white" : "dp-bg-faint dp-body"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          {dia && <ResumenDia dia={dia} />}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            {semana.dias.map((d, i) => (
              <div
                key={d.id}
                className={`flex items-center gap-0.5 rounded-lg ${i === diaIdx ? "dp-bg-ink" : "dp-bg-faint"}`}
              >
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => moverDia(i, -1)}
                    title={`Mover "${d.label}" antes de "${semana.dias[i - 1].label}"`}
                    className={`pl-1.5 text-xs ${i === diaIdx ? "text-white/70 hover:text-white" : "dp-muted hover:dp-text-brand"}`}
                  >
                    ◀
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDiaIdx(i)}
                  className={`rounded-lg py-1.5 text-sm font-medium transition-colors ${
                    i === diaIdx ? "text-white" : "dp-body"
                  } ${i === 0 ? "pl-3" : "pl-1.5"} ${semana.dias.length > 1 ? "pr-1" : "pr-3"}`}
                >
                  {d.label}
                </button>
                {i < semana.dias.length - 1 && (
                  <button
                    type="button"
                    onClick={() => moverDia(i, 1)}
                    title={`Mover "${d.label}" después de "${semana.dias[i + 1].label}"`}
                    className={`text-xs ${i === diaIdx ? "text-white/70 hover:text-white" : "dp-muted hover:dp-text-brand"}`}
                  >
                    ▶
                  </button>
                )}
                {semana.dias.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeDia(i)}
                    title="Eliminar día"
                    className={`pr-2 pl-1 text-xs ${i === diaIdx ? "text-white/70 hover:text-white" : "dp-muted hover:dp-alert"}`}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={addDia}
              className="dp-text-brand rounded-lg border border-dashed border-black/15 px-2.5 py-1 text-xs font-medium"
            >
              + Agregar día
            </button>
            {dia && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={copiarDiaAlPortapapeles}
                  title="Copiar los ejercicios de este día para pegarlos en otro día, otro cliente u otra sección (Sesiones/Tareas/Grupos)"
                  className="dp-text-brand rounded-lg border border-dashed border-black/15 px-2.5 py-1 text-xs font-medium"
                >
                  📋 Copiar día
                </button>
                <button
                  type="button"
                  onClick={pegarDiaDelPortapapeles}
                  title="Pegar un día copiado (reemplaza los bloques de este día)"
                  className="dp-text-brand rounded-lg border border-dashed border-black/15 px-2.5 py-1 text-xs font-medium"
                >
                  📋 Pegar día
                </button>
                {portapapelesMsg && <span className="dp-muted text-xs">{portapapelesMsg}</span>}
              </div>
            )}
            {semana.dias.length > 1 && (
              <div className="flex items-center gap-1.5">
                <select
                  value={diaFuenteCopiaId}
                  onChange={(e) => setDiaFuenteCopiaId(e.target.value)}
                  className="rounded-lg border border-black/10 px-1.5 py-1 text-xs outline-none focus:dp-border-brand"
                >
                  <option value="">Copiar día…</option>
                  {semana.dias
                    .filter((d) => d.id !== dia?.id)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={copiarDiaDentroDeSemana}
                  disabled={!diaFuenteCopiaId}
                  title={`Reemplaza los bloques de ${dia?.label ?? "este día"} por los del día elegido`}
                  className="dp-text-brand rounded-lg border border-dashed border-black/15 px-2.5 py-1 text-xs font-medium disabled:opacity-40"
                >
                  Copiar a {dia?.label}
                </button>
              </div>
            )}
          </div>

          {dia && (
            <div className="dp-surface dp-card-accent dp-border-lime rounded-2xl p-5 shadow-sm">
              <p className="dp-eyebrow mb-1" style={{ color: "var(--dp-lime)" }}>
                Día activo
              </p>
              <input
                value={dia.label}
                onChange={(e) => renameDia(diaIdx, e.target.value)}
                placeholder="Nombre del día (ej. Día 1)"
                className="dp-ink mb-2 w-full rounded-lg border border-black/10 px-3 py-1.5 text-sm font-semibold outline-none focus:dp-border-brand"
              />
              <input
                value={dia.foco}
                onChange={(e) => {
                  const valor = e.target.value;
                  updateDia((dia) => ({ ...dia, foco: valor }));
                }}
                placeholder="Foco del día (ej. Empuje superior / Tracción inferior)"
                className="mb-4 w-full rounded-lg border border-black/10 px-3 py-1.5 text-sm outline-none focus:dp-border-brand"
              />

              <SesionesPorDia sesiones={sesiones} diaLabel={dia.label} semanaCreatedAt={semana.created_at} />

              {semanasParaComparar.length > 0 && (
                <div className="mb-4">
                  <label className="flex items-center gap-2 text-xs">
                    <span className="dp-muted font-medium">Comparar con</span>
                    <select
                      value={compararValue}
                      onChange={(e) => setCompararValue(e.target.value)}
                      className="rounded-lg border border-black/10 px-2 py-1 text-xs outline-none focus:dp-border-brand"
                    >
                      <option value="">— Elegí un día de otra semana —</option>
                      {semanasParaComparar.map((s) => (
                        <optgroup key={s.id} label={`Semana ${s.numero}${s.mesociclo ? ` · ${s.mesociclo}` : ""}`}>
                          {s.dias.map((d) => (
                            <option key={d.id} value={valorComparar(s.id, d.label)}>
                              {d.label}
                              {d.foco ? ` — ${d.foco}` : ""}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                  {diaComparar && semanaComparar && (
                    <div className="dp-bg-faint mt-2 rounded-xl p-3">
                      <p className="dp-eyebrow dp-muted mb-1.5">
                        Semana {semanaComparar.numero} · {diaComparar.label}
                        {diaComparar.foco && ` — ${diaComparar.foco}`}
                      </p>
                      <div className="flex flex-col gap-2">
                        {diaComparar.bloques.map((b) => (
                          <div key={b.id}>
                            {b.title && (
                              <p className="dp-text-brand mb-0.5 text-[11px] font-semibold tracking-wide uppercase">
                                {b.title}
                              </p>
                            )}
                            <div className="flex flex-col gap-0.5">
                              {b.exercises.map((e) => (
                                <div key={e.id} className="flex items-center justify-between gap-2 text-xs">
                                  <span className="dp-body truncate">{e.nombre || "—"}</span>
                                  <span className="dp-muted shrink-0 font-mono">{resumenEjercicioPlan(e)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-3">
                {dia.bloques.map((b, bIdx) => {
                  const vol = calcVolumenBloque(b);
                  return (
                    <div key={b.id}>
                      <div className="dp-bg-faint dp-border-brand rounded-xl border-l-4 p-3">
                        <div className="mb-1.5 flex items-center justify-between">
                          <input
                            value={b.title}
                            onChange={(e) => renameBloque(bIdx, e.target.value)}
                            className="dp-ink border-none bg-transparent text-lg font-semibold tracking-wide uppercase outline-none focus:underline"
                            style={{ minWidth: 120 }}
                          />
                          <div className="flex items-center gap-2">
                            <span className="dp-muted font-mono text-xs">{vol.toLocaleString("es-CL")} kg vol.</span>
                            {bIdx > 0 && (
                              <button
                                type="button"
                                onClick={() => moverBloque(bIdx, -1)}
                                title="Mover bloque hacia arriba"
                                className="dp-muted hover:dp-text-brand text-sm"
                              >
                                ▲
                              </button>
                            )}
                            {bIdx < dia.bloques.length - 1 && (
                              <button
                                type="button"
                                onClick={() => moverBloque(bIdx, 1)}
                                title="Mover bloque hacia abajo"
                                className="dp-muted hover:dp-text-brand text-sm"
                              >
                                ▼
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeBloque(bIdx)}
                              title="Eliminar bloque"
                              className="dp-muted hover:dp-alert text-sm"
                            >
                              ✕
                            </button>
                          </div>
                        </div>

                        <div className="mb-2 flex flex-wrap items-center gap-1.5">
                          <select
                            value={b.grupoMuscular ?? ""}
                            onChange={(e) => setBloqueGrupoMuscular(bIdx, e.target.value as GrupoMuscular | "")}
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
                            value={b.cualidad ?? ""}
                            onChange={(e) => setBloqueCualidad(bIdx, e.target.value as CualidadFuerza | "")}
                            className="dp-body rounded-md border border-black/10 bg-white px-1.5 py-0.5 text-[11px] outline-none focus:dp-border-brand"
                          >
                            <option value="">Cualidad de fuerza…</option>
                            {CUALIDADES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          {b.cualidad &&
                            TABLA_INTENSIDAD[b.cualidad] &&
                            (() => {
                              const fila = TABLA_INTENSIDAD[b.cualidad];
                              return (
                                <>
                                  <span className="dp-muted font-mono text-[10px]">
                                    reps {fila.reps} · {fila.porcentaje1RM} · series/ejerc. {fila.seriesPorEjercicio}
                                    · desc. {fila.descanso}
                                  </span>
                                  {descansoDisponible(b) && (
                                    <button
                                      type="button"
                                      onClick={() => aplicarDescanso(bIdx)}
                                      className="dp-text-amber text-[10px] font-medium hover:underline"
                                    >
                                      Aplicar descanso sugerido
                                    </button>
                                  )}
                                </>
                              );
                            })()}
                        </div>

                        {b.exercises.length > 0 && (
                          <div
                            className="dp-muted grid gap-2 pb-1 text-[10px] font-medium tracking-wide uppercase"
                            style={{ gridTemplateColumns: EXERCISE_ROW_GRID_EDITABLE }}
                          >
                            <span>Ejercicio</span>
                            <span className="text-center">Ser.</span>
                            <span className="text-center">Rep.</span>
                            <span className="text-center">Kg</span>
                            <span className="text-right">Vol.</span>
                            <span />
                          </div>
                        )}

                        <div className="divide-y divide-black/5">
                          {b.exercises.map((ex, eIdx) => (
                            <ExerciseRow
                              key={ex.id}
                              ex={ex}
                              onChange={(next) => changeExercise(bIdx, eIdx, next)}
                              onRemove={() => removeExercise(bIdx, eIdx)}
                              biblioteca={biblioteca}
                              onSaveToBiblioteca={guardarEjercicioEnBiblioteca}
                              etiquetaBloque={{ grupoMuscular: b.grupoMuscular, cualidad: b.cualidad }}
                            />
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => addExercise(bIdx)}
                          className="dp-text-brand mt-2 flex items-center gap-1 text-xs font-medium hover:underline"
                        >
                          + Agregar ejercicio
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => insertBloqueAfter(bIdx)}
                        className="dp-muted hover:dp-text-brand mt-1.5 flex w-full items-center justify-center gap-1 py-1 text-[11px] font-medium"
                      >
                        + Insertar bloque aquí
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={addBloque}
                className="dp-text-brand mt-5 flex items-center gap-1.5 text-sm font-medium hover:underline"
              >
                + Agregar bloque
              </button>
            </div>
          )}

          <ResumenProgramacion
            dias={semana.dias}
            citas={citas}
            clienteId={clienteId}
            nivelPliometriaInicial={nivelPliometriaInicial}
          />

          {guardarError && <p className="dp-alert text-sm font-medium">⚠ {guardarError}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={guardarCambios}
              disabled={guardando}
              className="dp-bg-brand rounded-lg px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {guardando ? "Guardando…" : "Guardar cambios"}
            </button>
            {savedAt && !guardando && <span className="dp-muted text-xs">Guardado.</span>}

            {portalHabilitado && (
              <>
                <button
                  type="button"
                  onClick={compartirRutina}
                  disabled={compartiendo || !semana.cambios_sin_compartir}
                  className="dp-bg-ink rounded-lg px-5 py-2 text-sm font-medium text-white disabled:opacity-40"
                  title="El cliente solo ve cambios cuando compartís la rutina"
                >
                  {compartiendo ? "Compartiendo…" : "Compartir rutina"}
                </button>
                {sharedAt && !compartiendo ? (
                  <span className="dp-text-brand text-xs">✓ Compartida — el cliente ya la ve.</span>
                ) : semana.cambios_sin_compartir ? (
                  <span className="dp-alert text-xs">⚠ Cambios sin compartir</span>
                ) : (
                  <span className="dp-muted text-xs">✓ El cliente ve esta versión</span>
                )}
              </>
            )}

            <a
              href={`/clientes/${clienteId}/plan/rutina.pdf?semana=${semana.id}`}
              target="_blank"
              rel="noreferrer"
              className="dp-text-brand text-xs font-medium underline"
            >
              ⬇ Descargar PDF de esta semana
            </a>
          </div>
        </>
      )}
    </div>
  );
}
