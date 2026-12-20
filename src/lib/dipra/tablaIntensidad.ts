// Tabla de referencia de intensidad por cualidad de fuerza (NSCA +
// adaptación práctica, actualizada por Nicolás — reemplaza la tabla
// anterior de Movement Solutions). Son reglas generales, no prescripciones
// estrictas — cada atleta puede salirse del rango según su caso.
// `setsSemana` es SETS SEMANALES POR GRUPO MUSCULAR (sumando todos los días
// de la semana activa que trabajen esa cualidad para ese grupo) — queda
// `undefined` en las cualidades que la NSCA dice que se programan por
// calidad y no por volumen (potencia). Para contar series conviene usar
// conteo fraccional: un ejercicio que trabaja un músculo de forma indirecta
// cuenta como media serie para ese músculo (criterio manual del
// profesional, no automatizado acá).
import type { BloquePlan, CualidadFuerza, DiaPlan, EjercicioPlan, GrupoMuscular, NivelPliometria } from "./types";

export interface FilaIntensidad {
  reps: string;
  porcentaje1RM: string;
  // Series por ejercicio en una sesión (distinto de `setsSemana`, que es el
  // acumulado semanal por grupo muscular).
  seriesPorEjercicio: string;
  setsSemana?: [number, number];
  // Aclaración de la NSCA sobre `setsSemana` cuando el número solo no
  // alcanza (ej. "se programa por calidad, no por volumen").
  notaSetsSemana?: string;
  descanso: string;
}

export const TABLA_INTENSIDAD: Record<CualidadFuerza, FilaIntensidad> = {
  "Fuerza Máxima": {
    reps: "≤6",
    porcentaje1RM: "≥85%",
    seriesPorEjercicio: "2-6",
    setsSemana: [4, 10],
    notaSetsSemana: "directas, en 2 o más días",
    descanso: "2-5 min",
  },
  "Fuerza General / Base": {
    reps: "4-8",
    porcentaje1RM: "75-85%",
    seriesPorEjercicio: "3-5",
    setsSemana: [6, 12],
    descanso: "2-3 min",
  },
  "Hipertrofia Funcional": {
    reps: "6-12",
    porcentaje1RM: "67-85%",
    seriesPorEjercicio: "3-6",
    setsSemana: [10, 20],
    notaSetsSemana: "contando todos los ejercicios",
    descanso: "1-3 min",
  },
  "Hipertrofia No Funcional": {
    reps: "8-15",
    porcentaje1RM: "60-75%",
    seriesPorEjercicio: "2-4",
    setsSemana: [4, 8],
    notaSetsSemana: "directas por músculo — complementa el volumen de hipertrofia funcional",
    descanso: "1-2 min",
  },
  "Resistencia a la Fuerza": {
    reps: "≥12",
    porcentaje1RM: "≤67%",
    seriesPorEjercicio: "2-3",
    setsSemana: [6, 10],
    descanso: "<30s",
  },
  "Potencia (Esfuerzo Único)": {
    reps: "1-2",
    porcentaje1RM: "80-90% en olímpicos",
    seriesPorEjercicio: "3-5",
    notaSetsSemana: "se programa por calidad, no por volumen",
    descanso: "2-5 min",
  },
  "Resistencia a la Potencia": {
    reps: "3-5",
    porcentaje1RM: "75-85% en olímpicos",
    seriesPorEjercicio: "3-5",
    notaSetsSemana: "ídem — por calidad, no por volumen",
    descanso: "2-5 min",
  },
  // No se mide en reps/%1RM como el resto — "contactos por sesión" ocupa
  // el campo reps, con el detalle por nivel en notaSetsSemana. Sin
  // setsSemana a propósito (misma lógica que potencia: se programa por
  // calidad, no por volumen semanal).
  Pliometría: {
    reps: "80-140 contactos/sesión según nivel",
    porcentaje1RM: "—",
    seriesPorEjercicio: "según plan",
    notaSetsSemana: "Principiante 80-100 · Intermedio 100-120 · Avanzado 120-140 contactos",
    descanso: "trabajo:pausa 1:5 a 1:10",
  },
  // Ej. landmine rotation, cable woodchop, lanzamiento rotacional con
  // medicine ball, Pallof press — explosivo/anti-rotación, sin 1RM de
  // referencia. Igual que Potencia: se programa por calidad, no por
  // volumen semanal, sin setsSemana a propósito.
  "Fuerza Rotacional": {
    reps: "3-6",
    porcentaje1RM: "—",
    seriesPorEjercicio: "3-5",
    notaSetsSemana: "se programa por calidad, no por volumen",
    descanso: "2-3 min",
  },
};

export const CUALIDADES: CualidadFuerza[] = [
  "Fuerza Máxima",
  "Fuerza General / Base",
  "Hipertrofia Funcional",
  "Hipertrofia No Funcional",
  "Resistencia a la Fuerza",
  "Potencia (Esfuerzo Único)",
  "Resistencia a la Potencia",
  "Pliometría",
  "Fuerza Rotacional",
];

// Mismo detalle de PLIOMETRIA_NSCA/PLIOMETRIA_NOTAS, ahora también
// disponible como cualidad elegible en un bloque (con su propia línea de
// sugerencia, igual que el resto) — se deja esta tabla aparte además
// porque trae el desglose completo por nivel que no entra en una sola
// línea de sugerencia.
export const PLIOMETRIA_NSCA: { nivel: string; contactos: string }[] = [
  { nivel: "Principiante", contactos: "80-100" },
  { nivel: "Intermedio", contactos: "100-120" },
  { nivel: "Avanzado", contactos: "120-140" },
];

// Parsea el rango de PLIOMETRIA_NSCA ("80-100") a números — el rango es POR
// SESIÓN, no semanal (ver contactosPliometriaPorDia).
function rangoContactosPorNivel(nivel: NivelPliometria): [number, number] {
  const fila = PLIOMETRIA_NSCA.find((f) => f.nivel === nivel);
  const [min, max] = (fila?.contactos ?? "0-0").split("-").map(Number);
  return [min, max];
}

export const PLIOMETRIA_NOTAS: string[] = [
  "48 a 72h de recuperación entre sesiones del mismo segmento corporal — en la práctica, 1 a 3 sesiones por semana.",
  "Descanso entre series con relación trabajo:pausa de 1:5 a 1:10, priorizando la calidad de cada contacto.",
];

// Taxonomía de clasificación de saltos pliométricos (NSCA) — para describir
// QUÉ TIPO de salto es un ejercicio de Pliometría, no cuánto volumen/
// descanso le corresponde (eso ya lo cubre TABLA_INTENSIDAD). Se muestra en
// ExerciseRow solo cuando la cualidad efectiva del ejercicio es
// "Pliometría".
export const TIPOS_INICIACION_SALTO = [
  "No contramovimiento (NCM)",
  "Contramovimiento (CM)",
  "Doble contacto (DC)",
  "Continuo (CONT)",
  "Drop jump (DJ)",
] as const;

export const TIPOS_MOVIMIENTO_SALTO = ["Jump", "Bound", "Hop"] as const;

export const DIRECCIONES_SALTO = ["Lineal", "Lateral", "Rotacional"] as const;

export const ENFASIS_SALTO = ["Vertical", "Horizontal"] as const;

export const GRUPOS_MUSCULARES: GrupoMuscular[] = [
  "Empuje superior",
  "Tracción superior",
  "Empuje inferior",
  "Tracción inferior",
  "Full body",
  "Core",
];

// Cualidades de alta demanda de SNC (trabajo cerca del máximo o explosivo) —
// necesitan más descanso (48-72h) que una sesión de fuerza general/
// hipertrofia sobre el mismo grupo muscular (24-48h o menos). Resistencia a
// la potencia entra acá también: a diferencia de potencia esfuerzo único
// (1-2 reps, sin caída de velocidad dentro de la serie), acá sí se
// acumula fatiga entre repetición y repetición (3-5 reps a intensidad
// olímpica) — esa fatiga repetida es la que pide el mismo resguardo de
// descanso. Pliometría también entra: la propia referencia NSCA pide
// 48-72h de recuperación entre sesiones del mismo segmento corporal.
const ALTA_DEMANDA_SNC: CualidadFuerza[] = [
  "Fuerza Máxima",
  "Potencia (Esfuerzo Único)",
  "Resistencia a la Potencia",
  "Pliometría",
  "Fuerza Rotacional",
];

// Grupo muscular/cualidad "efectivos" de un ejercicio: lo que el ejercicio
// trae puesto a mano tiene prioridad (bloques "recíprocos" que alternan
// ejercicios de distinto grupo, ej. goblet squat + pull over en el mismo
// bloque); si no, hereda lo del bloque.
export function etiquetaEfectiva(
  bloque: BloquePlan,
  ejercicio: EjercicioPlan
): { grupoMuscular?: GrupoMuscular; cualidad?: CualidadFuerza } {
  return {
    grupoMuscular: ejercicio.grupoMuscular ?? bloque.grupoMuscular,
    cualidad: ejercicio.cualidad ?? bloque.cualidad,
  };
}

export interface ResumenCualidad {
  grupoMuscular: GrupoMuscular;
  cualidad: CualidadFuerza;
  setsTotales: number;
  // Copiado de fila.setsSemana, ya narrowed a no-undefined (solo se arma
  // esta fila cuando la tabla trae un rango semanal) — evita que el que
  // consume esto tenga que volver a chequear el optional.
  setsSemanaSugerido: [number, number];
  fila: FilaIntensidad;
  estado: "bajo" | "dentro" | "sobre";
}

// Reps representativas de un ejercicio — si varían por serie (ej. pirámide
// 5-3-3-1), toma la más alta: alcanza con que ALGUNA serie pase el umbral de
// hipertrofia para que el ejercicio ya esté construyendo algo de eso.
function repsEfectivas(e: EjercicioPlan): number {
  const repsSeriesActivo = (e.repsSeries ?? []).some((r) => Number(r) > 0);
  if (repsSeriesActivo) {
    return Math.max(...(e.repsSeries ?? []).map((r) => Number(r) || 0));
  }
  return Number(e.reps) || 0;
}

// Suma los sets (campo `series`) de cada ejercicio de la semana que tenga
// TANTO grupo muscular COMO cualidad efectivos (propios o heredados del
// bloque) — un ejercicio a medio describir no debe sumar a la sugerencia.
// El rango de la tabla (ej. 3-6 sets/semana de hipertrofia) es POR GRUPO
// MUSCULAR, así que se agrupa por grupo+cualidad, no solo por cualidad —
// 3 sets de tracción + 2 de empuje, ambos hipertrofia, son dos series
// separadas (3-6 y 3-6), no "5 de hipertrofia" sumados.
export function resumenSetsPorCualidad(dias: DiaPlan[]): ResumenCualidad[] {
  const totales = new Map<string, { grupoMuscular: GrupoMuscular; cualidad: CualidadFuerza; sets: number }>();
  const sumar = (grupoMuscular: GrupoMuscular, cualidad: CualidadFuerza, sets: number) => {
    const key = `${grupoMuscular}::${cualidad}`;
    const entry = totales.get(key) ?? { grupoMuscular, cualidad, sets: 0 };
    entry.sets += sets;
    totales.set(key, entry);
  };
  dias.forEach((dia) => {
    dia.bloques.forEach((b) => {
      b.exercises.forEach((e) => {
        const { grupoMuscular, cualidad } = etiquetaEfectiva(b, e);
        if (!cualidad || !grupoMuscular) return;
        const sets = Number(e.series) || 0;
        sumar(grupoMuscular, cualidad, sets);
        // Fuerza General / Base también construye hipertrofia, pero solo si
        // se hace a más de 5 reps — a 5 o menos es más esfuerzo máximo/SNC
        // (como Fuerza Máxima, que nunca suma acá) que estímulo de
        // hipertrofia real. Se decide por la cualidad que el profesional
        // tageó, sin adivinar por el nombre del ejercicio.
        if (cualidad === "Fuerza General / Base" && repsEfectivas(e) > 5) {
          sumar(grupoMuscular, "Hipertrofia Funcional", sets);
        }
      });
    });
  });

  const resultado: ResumenCualidad[] = [];
  totales.forEach(({ grupoMuscular, cualidad, sets }) => {
    const fila = TABLA_INTENSIDAD[cualidad];
    // Sin fila (cualidad vieja que ya no existe en la tabla) o sin rango
    // semanal (la NSCA dice que esa cualidad se programa por calidad, no
    // por volumen) — no hay con qué comparar, se omite de la sugerencia.
    if (!fila?.setsSemana) return;
    const [min, max] = fila.setsSemana;
    const estado: ResumenCualidad["estado"] = sets < min ? "bajo" : sets > max ? "sobre" : "dentro";
    resultado.push({ grupoMuscular, cualidad, setsTotales: sets, setsSemanaSugerido: fila.setsSemana, fila, estado });
  });

  // Orden por cualidad (según el orden de CUALIDADES, no alfabético — ese
  // orden sigue una progresión lógica: Fuerza Máxima/General, Hipertrofia,
  // Resistencia, Potencia, Pliometría...), y dentro de cada cualidad por
  // grupo muscular.
  return resultado.sort(
    (a, b) => CUALIDADES.indexOf(a.cualidad) - CUALIDADES.indexOf(b.cualidad) || a.grupoMuscular.localeCompare(b.grupoMuscular)
  );
}

// A diferencia del resto de cualidades, la NSCA da el estándar de
// pliometría en contactos por SESIÓN según nivel (ver PLIOMETRIA_NSCA), no
// un rango semanal — por eso contactosPliometriaPorDia compara cada DÍA por
// separado contra el rango del nivel del cliente, en vez de un total
// semanal (reps × series, duplicando si el ejercicio es unilateral, igual
// criterio que volumenEjercicio).
function contactosEjercicio(e: EjercicioPlan): number {
  const repsSeries = (e.repsSeries ?? []).map((r) => Number(r) || 0);
  const repsActivo = repsSeries.some((r) => r > 0);
  const factor = e.unilateral ? 2 : 1;

  if (!repsActivo) {
    return (Number(e.series) || 0) * (Number(e.reps) || 0) * factor;
  }

  const seriesCount = Math.max(Number(e.series) || 0, repsSeries.length);
  let total = 0;
  for (let i = 0; i < seriesCount; i++) {
    total += (repsSeries[i] ?? 0) * factor;
  }
  return total;
}

export function contactosPliometriaSemana(dias: DiaPlan[]): number {
  let total = 0;
  dias.forEach((dia) => {
    dia.bloques.forEach((b) => {
      b.exercises.forEach((e) => {
        const { cualidad } = etiquetaEfectiva(b, e);
        if (cualidad !== "Pliometría") return;
        total += contactosEjercicio(e);
      });
    });
  });
  return total;
}

export interface ContactosPliometriaDia {
  diaLabel: string;
  contactos: number;
  // Solo si se pasa un nivel — null cuando el cliente todavía no tiene
  // nivel de pliometría definido en su ficha (sin eso no hay con qué
  // comparar, ver nivel_pliometria en types.ts).
  estado: "bajo" | "dentro" | "sobre" | null;
  rangoSugerido: [number, number] | null;
}

// Un día por fila (no un total semanal) porque el rango NSCA es por
// SESIÓN — ver nota más arriba. Solo incluye días que de verdad tienen
// pliometría programada.
export function contactosPliometriaPorDia(dias: DiaPlan[], nivel: NivelPliometria | null): ContactosPliometriaDia[] {
  const rango = nivel ? rangoContactosPorNivel(nivel) : null;
  return dias
    .map((dia) => {
      let contactos = 0;
      dia.bloques.forEach((b) => {
        b.exercises.forEach((e) => {
          const { cualidad } = etiquetaEfectiva(b, e);
          if (cualidad !== "Pliometría") return;
          contactos += contactosEjercicio(e);
        });
      });
      const estado: ContactosPliometriaDia["estado"] = !rango
        ? null
        : contactos < rango[0]
          ? "bajo"
          : contactos > rango[1]
            ? "sobre"
            : "dentro";
      return { diaLabel: dia.label, contactos, estado, rangoSugerido: rango };
    })
    .filter((d) => d.contactos > 0);
}

export interface AlertaDescanso {
  grupoMuscular: GrupoMuscular;
  cualidad: CualidadFuerza;
  diasCount: number;
  // Si la agenda tiene al menos dos citas reales agendadas para los días
  // involucrados, el gap real (en horas) entre el par más cercano, y sus
  // fechas — reemplaza el aviso genérico por uno con el calendario real.
  horasReales?: number;
  fechaDesde?: string; // ISO datetime
  fechaHasta?: string; // ISO datetime
}

// Cita mínima que necesita este cálculo (evita acoplar tablaIntensidad.ts
// al tipo completo Cita de la agenda).
export interface CitaParaDescanso {
  fecha: string; // date
  hora: string; // time
  dia_plan_label?: string | null;
}

// Si un mismo grupo muscular aparece en más de un día trabajando una
// cualidad de alta demanda de SNC, cruza los días con la agenda real
// (`citas`, vía `dia_plan_label`) para calcular el gap real entre las dos
// sesiones agendadas más cercanas. Con calendario real:
//  - gap < 72h: alerta con las horas reales.
//  - gap >= 72h: sin alerta (el calendario ya muestra que está bien).
// Sin al menos dos citas agendadas para esos días todavía, se mantiene el
// aviso genérico basado solo en la estructura del plan.
export function alertasDescanso(dias: DiaPlan[], citas: CitaParaDescanso[] = []): AlertaDescanso[] {
  const conteo = new Map<string, { grupoMuscular: GrupoMuscular; cualidad: CualidadFuerza; diasLabels: Set<string> }>();
  dias.forEach((dia) => {
    dia.bloques.forEach((b) => {
      b.exercises.forEach((e) => {
        const { grupoMuscular, cualidad } = etiquetaEfectiva(b, e);
        if (!grupoMuscular || !cualidad || !ALTA_DEMANDA_SNC.includes(cualidad)) return;
        const key = `${grupoMuscular}::${cualidad}`;
        const entry = conteo.get(key) ?? { grupoMuscular, cualidad, diasLabels: new Set<string>() };
        entry.diasLabels.add(dia.label);
        conteo.set(key, entry);
      });
    });
  });

  const resultado: AlertaDescanso[] = [];

  conteo.forEach((e) => {
    if (e.diasLabels.size <= 1) return;

    const fechas = citas
      .filter((c) => c.dia_plan_label && e.diasLabels.has(c.dia_plan_label))
      .map((c) => new Date(`${c.fecha}T${c.hora}`))
      .filter((d) => !Number.isNaN(d.getTime()))
      .sort((a, b) => a.getTime() - b.getTime());

    if (fechas.length >= 2) {
      let minGapMs = Infinity;
      let par: [Date, Date] = [fechas[0], fechas[1]];
      for (let i = 1; i < fechas.length; i++) {
        const gap = fechas[i].getTime() - fechas[i - 1].getTime();
        if (gap < minGapMs) {
          minGapMs = gap;
          par = [fechas[i - 1], fechas[i]];
        }
      }
      const horas = Math.round(minGapMs / 3_600_000);
      if (horas < 72) {
        resultado.push({
          grupoMuscular: e.grupoMuscular,
          cualidad: e.cualidad,
          diasCount: e.diasLabels.size,
          horasReales: horas,
          fechaDesde: par[0].toISOString(),
          fechaHasta: par[1].toISOString(),
        });
      }
      return;
    }

    resultado.push({ grupoMuscular: e.grupoMuscular, cualidad: e.cualidad, diasCount: e.diasLabels.size });
  });

  return resultado;
}

// El campo "Tiempo" (tiempoSerie) es trabajo isométrico/por tiempo en vez
// de reps (ej. plancha 30 seg) — NO es una medida de intensidad ni de
// descanso, así que a propósito nunca se autocompleta con una sugerencia
// (confundía: 30'' de iso squat no es lo mismo que 10 sentadillas en 30'',
// la cantidad en el tiempo/velocidad de ejecución es lo que importa). El
// campo que sí tiene sugerencia de la tabla es el descanso entre series,
// que varía según la cualidad (ej. fuerza máxima 2-5min vs. resistencia a
// la fuerza <30s) — ver aplicarDescansoSugerido más abajo.

// Al taggear un bloque (o un ejercicio suelto, en un bloque recíproco) con
// una cualidad, se puede aplicar el descanso sugerido de la tabla de un
// toque — cada ejercicio usa su propia cualidad efectiva (la suya si la
// tiene, si no la del bloque), el profesional lo puede editar después si
// su caso es distinto.
export function aplicarDescansoSugerido(bloque: BloquePlan): BloquePlan {
  return {
    ...bloque,
    exercises: bloque.exercises.map((e) => {
      const { cualidad } = etiquetaEfectiva(bloque, e);
      const descanso = cualidad ? TABLA_INTENSIDAD[cualidad]?.descanso : undefined;
      return descanso ? { ...e, descanso } : e;
    }),
  };
}

// Si la cualidad efectiva de ALGÚN ejercicio del bloque tiene un descanso
// definido en la tabla, vale la pena mostrar el botón "Aplicar descanso
// sugerido".
export function descansoDisponible(bloque: BloquePlan): boolean {
  return bloque.exercises.some((e) => {
    const { cualidad } = etiquetaEfectiva(bloque, e);
    return !!(cualidad && TABLA_INTENSIDAD[cualidad]?.descanso);
  });
}

