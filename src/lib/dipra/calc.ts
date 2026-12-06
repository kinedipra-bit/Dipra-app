// Funciones de cálculo migradas 1:1 desde dipra-app.jsx. No reinterpretar
// las fórmulas — ver informe de migración para el detalle de cada una.

export function tonoEscala(n: number): "dp-bg-alert" | "dp-bg-amber" | "dp-bg-brand" {
  if (n < 4) return "dp-bg-alert";
  if (n <= 6) return "dp-bg-amber";
  return "dp-bg-brand";
}

// Para pilares donde un valor alto es negativo (ej. estrés), se invierte
// la escala antes de asignar el color: 10 se lee como "malo" (rojo).
export function tonoEscalaPilar(valor: number, invertido?: boolean) {
  const efectivo = invertido ? 11 - valor : valor;
  return tonoEscala(efectivo);
}

type Ejercicio = {
  series?: number | string;
  reps?: number | string;
  kg?: number | string;
  pesosSeries?: (number | string)[];
  repsSeries?: (number | string)[];
  unilateral?: boolean;
  pesoCadaUno?: boolean;
  cargaTipo?: CargaTipo;
  tipoCarga?: string;
  tiempoSerie?: string;
};
type Bloque = { exercises: Ejercicio[] };
type Dia = { bloques: Bloque[] };

export type CargaTipo = "kg" | "banda" | "peso_corporal" | "tiempo" | "vueltas";

type EjercicioConCarga = { cargaTipo?: CargaTipo; tipoCarga?: string; tiempoSerie?: string; kg?: number | string };

// `cargaTipo` es el campo nuevo; para ejercicios cargados antes de que
// existiera, se infiere de lo que ya tenían (tipoCarga "Banda"/"Peso
// corporal", o tiempoSerie cargado sin kg) — así ningún ejercicio viejo
// queda mostrando el selector en blanco.
export function cargaTipoEfectivo(e: EjercicioConCarga): CargaTipo {
  if (e.cargaTipo) return e.cargaTipo;
  if (e.tipoCarga === "Banda") return "banda";
  if (e.tipoCarga === "Peso corporal") return "peso_corporal";
  if (e.tiempoSerie && !(Number(e.kg) || 0)) return "tiempo";
  return "kg";
}

// Si `pesosSeries` y/o `repsSeries` tienen valores cargados, el volumen se
// calcula sumando reps × kg serie por serie (mismo índice = misma serie;
// el que no está activo usa el valor uniforme `reps`/`kg` para todas las
// series). Si ninguno está activo, se usa la fórmula uniforme
// series × reps × kg.
//
// Dos formas distintas de "duplicar" que no son lo mismo:
// - `unilateral` ("10 reps por lado"): se hacen el doble de repeticiones
//   reales (una tanda por lado) → se duplican las reps.
// - `pesoCadaUno` (ej. dos mancuernas de 7,5 kg cada una): el número
//   cargado es el peso de CADA implemento, no el total → se duplica el kg.
export function volumenEjercicio(e: Ejercicio): number {
  // Si la carga no es en Kg (banda/peso corporal/tiempo/vueltas), `kg` (y
  // pesosSeries) puede traer un número viejo de antes de cambiar el tipo —
  // nunca se limpia al cambiar el selector "Carga" — pero no representa
  // peso real, así que no debe sumar al volumen.
  if (cargaTipoEfectivo(e) !== "kg") return 0;
  const factorPeso = e.pesoCadaUno ? 2 : 1;
  const pesosSeries = (e.pesosSeries ?? []).map((p) => Number(p) || 0);
  const repsSeries = (e.repsSeries ?? []).map((r) => Number(r) || 0);
  const pesosActivo = pesosSeries.some((p) => p > 0);
  const repsActivo = repsSeries.some((r) => r > 0);

  if (!pesosActivo && !repsActivo) {
    const repsBase = Number(e.reps) || 0;
    const reps = e.unilateral ? repsBase * 2 : repsBase;
    return (Number(e.series) || 0) * reps * (Number(e.kg) || 0) * factorPeso;
  }

  const repsUniforme = Number(e.reps) || 0;
  const kgUniforme = Number(e.kg) || 0;
  const seriesCount = Math.max(Number(e.series) || 0, pesosSeries.length, repsSeries.length);

  let total = 0;
  for (let i = 0; i < seriesCount; i++) {
    const repsBase = repsActivo ? repsSeries[i] ?? 0 : repsUniforme;
    const reps = e.unilateral ? repsBase * 2 : repsBase;
    const kg = pesosActivo ? pesosSeries[i] ?? 0 : kgUniforme;
    total += reps * kg * factorPeso;
  }
  return total;
}

type EjercicioSesionVol = {
  seriesReal?: number | string;
  repsReal?: number | string;
  kgReal?: number | string;
  pesosSeriesReal?: (number | string)[];
  repsSeriesReal?: (number | string)[];
  unilateral?: boolean;
  pesoCadaUno?: boolean;
  cargaTipo?: CargaTipo;
  tipoCarga?: string;
  tiempoSerie?: string;
};

// Mismo criterio que volumenEjercicio, pero sobre lo REALMENTE ejecutado en
// una sesión (EjercicioSesion) en vez de lo planificado — se usa para el
// resumen histórico mensual del portal del atleta. Igual que ahí, si
// pesosSeriesReal y/o repsSeriesReal tienen valores, se empareja cada
// índice (misma serie); lo que no está activo usa el valor uniforme
// repsReal/kgReal para todas las series.
export function volumenEjercicioSesion(e: EjercicioSesionVol): number {
  // Mismo criterio que volumenEjercicio: si la carga no es en Kg, kgReal
  // no representa peso real y no debe sumar al volumen.
  const tipo = cargaTipoEfectivo({ cargaTipo: e.cargaTipo, tipoCarga: e.tipoCarga, tiempoSerie: e.tiempoSerie, kg: e.kgReal });
  if (tipo !== "kg") return 0;
  const factorPeso = e.pesoCadaUno ? 2 : 1;
  const pesosSeries = (e.pesosSeriesReal ?? []).map((p) => Number(p) || 0);
  const repsSeries = (e.repsSeriesReal ?? []).map((r) => Number(r) || 0);
  const pesosActivo = pesosSeries.some((p) => p > 0);
  const repsActivo = repsSeries.some((r) => r > 0);

  if (!pesosActivo && !repsActivo) {
    const repsBase = Number(e.repsReal) || 0;
    const reps = e.unilateral ? repsBase * 2 : repsBase;
    return (Number(e.seriesReal) || 0) * reps * (Number(e.kgReal) || 0) * factorPeso;
  }

  const repsUniforme = Number(e.repsReal) || 0;
  const kgUniforme = Number(e.kgReal) || 0;
  const seriesCount = Math.max(Number(e.seriesReal) || 0, pesosSeries.length, repsSeries.length);

  let total = 0;
  for (let i = 0; i < seriesCount; i++) {
    const repsBase = repsActivo ? repsSeries[i] ?? 0 : repsUniforme;
    const reps = e.unilateral ? repsBase * 2 : repsBase;
    const kg = pesosActivo ? pesosSeries[i] ?? 0 : kgUniforme;
    total += reps * kg * factorPeso;
  }
  return total;
}

export function calcVolumenBloque(bloque: Bloque) {
  return bloque.exercises.reduce((sum, e) => sum + volumenEjercicio(e), 0);
}

export function calcVolumenDia(dia: Dia) {
  return dia.bloques.reduce((sum, b) => sum + calcVolumenBloque(b), 0);
}

// FMS ---------------------------------------------------------------------

export function sideVal(raw: string | number | null | undefined): number | null {
  if (raw === "" || raw === undefined || raw === null) return null;
  return Number(raw);
}

export function finalScore(
  dRaw: string | number | null | undefined,
  iRaw: string | number | null | undefined
): number | null {
  const d = sideVal(dRaw);
  const i = sideVal(iRaw);
  if (d === null && i === null) return null;
  if (d === null) return i;
  if (i === null) return d;
  return Math.min(d, i);
}

export interface FmsData {
  sentadilla: string | number;
  pasoValla: { d: string | number; i: string | number };
  estocada: { d: string | number; i: string | number };
  clearingTobDolor?: { d: boolean; i: boolean };
  clearingTobMob?: { d: boolean; i: boolean };
  hombro: { d: string | number; i: string | number };
  clearingHombro: { d: boolean; i: boolean };
  aslr: { d: string | number; i: string | number };
  pushUp: string | number;
  clearingExtension: boolean;
  rotacion: { d: string | number; i: string | number };
  clearingFlexion: boolean;
  toeTouch?: string | number;
  clearingMuneca?: { der: boolean; izq: boolean };
  seguimientoPropio?: Record<string, string>;
  // Comentario libre de la evaluación completa — para observaciones que no
  // son de un movimiento puntual (ej. compensaciones, pruebas extra hechas
  // para corroborar un hallazgo).
  comentario?: string;
}

// Los clearing tests (tobillo, hombro, extensión, flexión, muñeca) se
// registran como dato clínico propio, pero NO fuerzan el puntaje a 0: un
// clearing positivo no implica necesariamente que el movimiento evaluado
// (push up, estabilidad rotacional, etc.) haya dolido — el profesional
// carga el puntaje real que corresponda.
export function calcularFinalesFms(fms: FmsData) {
  return {
    sentadilla: sideVal(fms.sentadilla),
    pasoValla: finalScore(fms.pasoValla.d, fms.pasoValla.i),
    estocada: finalScore(fms.estocada.d, fms.estocada.i),
    hombro: finalScore(fms.hombro.d, fms.hombro.i),
    aslr: finalScore(fms.aslr.d, fms.aslr.i),
    pushUp: sideVal(fms.pushUp),
    rotacion: finalScore(fms.rotacion.d, fms.rotacion.i),
  };
}

export function totalFms(finales: Record<string, number | null>) {
  return Object.values(finales).reduce((sum: number, v) => sum + (typeof v === "number" ? v : 0), 0);
}

// Composición corporal ------------------------------------------------------

export function imc(tallaCm: number | string, pesoKg: number | string): string {
  const t = Number(tallaCm);
  const p = Number(pesoKg);
  if (!t || !p) return "—";
  return (p / (t / 100) ** 2).toFixed(1);
}

// Evolución / rendimiento ----------------------------------------------------

export function deficitExplosivo(cmj: number, squatJump: number): number | null {
  if (!squatJump) return null;
  return ((cmj - squatJump) / squatJump) * 100;
}

// Interpretación DIPRA del déficit CMJ vs. salto sin contramovimiento
// (NCMJ/squat jump) — reemplaza el umbral binario "bajo 15% = alerta" por
// los 3 perfiles reales de la literatura. El déficit NO mide
// "explosividad" directamente: mide cuánto aporta el contramovimiento
// respecto de un salto estático, así que ningún perfil es por sí solo
// "malo" — cada uno trae su propia lectura y orientación.
export type PerfilDeficitExplosivo = "baja_contribucion" | "equilibrado" | "alta_contribucion";

export function perfilDeficitExplosivo(deficitPct: number): PerfilDeficitExplosivo {
  if (deficitPct < 5) return "baja_contribucion";
  if (deficitPct <= 15) return "equilibrado";
  return "alta_contribucion";
}

export const DEFICIT_EXPLOSIVO_INFO: Record<
  PerfilDeficitExplosivo,
  { rango: string; label: string; interpretacion: string; orientacion: string; tono: "amber" | "brand" }
> = {
  baja_contribucion: {
    rango: "< 5%",
    label: "Baja contribución del contramovimiento",
    interpretacion:
      "El CMJ supera poco al salto sin contramovimiento (SJ/NCMJ) — baja ganancia relativa por el contramovimiento. No significa necesariamente baja explosividad.",
    orientacion:
      "Revisar especialmente el SJ y la capacidad concéntrica. Si ambos saltos son altos, puede existir un perfil explosivo con poca dependencia del ciclo de estiramiento-acortamiento.",
    tono: "amber",
  },
  equilibrado: {
    rango: "5-15%",
    label: "Contribución equilibrada",
    interpretacion: "Existe una contribución relevante del contramovimiento, sin una dependencia excesiva de este.",
    orientacion: "Mantener y desarrollar fuerza, potencia y capacidad reactiva según las demandas del deporte.",
    tono: "brand",
  },
  alta_contribucion: {
    rango: "> 15%",
    label: "Alta contribución del contramovimiento / posible déficit de iniciación",
    interpretacion:
      "El CMJ mejora considerablemente respecto del SJ/NCMJ. Puede existir buena utilización del ciclo de estiramiento-acortamiento, pero también una menor capacidad de generar impulso desde una situación estática.",
    orientacion:
      "Considerar fuerza explosiva desde posiciones estáticas, producción rápida de fuerza y trabajo concéntrico, manteniendo la capacidad reactiva.",
    tono: "amber",
  },
};

export function maxDe<T extends Record<string, number>>(hist: T[], key: keyof T): number {
  return Math.max(...hist.map((h) => Number(h[key]) || 0), 1);
}

export function isPR<T extends Record<string, number>>(hist: T[], key: keyof T, value: number): boolean {
  const max = Math.max(...hist.map((h) => Number(h[key]) || 0));
  return value === max && value > 0;
}
