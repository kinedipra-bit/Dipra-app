import ExcelJS from "exceljs";
import type { BloquePlan, DiaPlan, EjercicioPlan } from "./types";

// Lee una planilla de rutina armada con el formato que ya usa Nicolás (hoja
// con "Plani" en el nombre — ej. "PLANIFICACIÓN") y la convierte a las
// mismas semanas/días/bloques/ejercicios que arma la app a mano — para no
// tener que transcribir rutina por ejercicio al migrar un cliente que ya
// tenía su plan en Excel.
//
// El parseo es por CONTENIDO (qué dice cada celda), no por posición fija de
// fila/columna — así sigue funcionando aunque un cliente tenga más o menos
// bloques, días o semanas que otro, mientras respete el mismo esquema de
// columnas por día: una columna "N°:" + el nombre del ejercicio (combinada)
// + SERIES + REPS + PESO + dos columnas finales que son "Indicaciones:"
// (combinadas en una) en bloques de calentamiento, o "RPE:"/"RIR:" por
// separado en bloques de fuerza. Cada ejercicio de un bloque de fuerza tiene
// además una fila de "lo realizado" (relleno amarillo, ignorada acá — Plan
// es lo planificado, no la sesión real) y una fila de Tempo/Descanso.

export interface RutinaExcelResultado {
  objetivo: string;
  mesociclo: string;
  semanas: { numero: number; dias: DiaPlan[] }[];
}

// Antes el título era "DIPRA · PLANIFICACIÓN · SEMANA N"; la planilla 2027
// lo simplificó a solo "SEMANA N" — se aceptan ambas variantes.
const RE_SEMANA = /(?:PLANIFICACI[ÓO]N\s*[·.\-:]?\s*)?SEMANA\s*(\d+)/i;
const RE_DIA = /^D[ÍI]A\s*(\d+)\s*(?:[·.:-]\s*(.*))?$/i;

// Las celdas combinadas en ExcelJS "espejan" el valor de la celda maestra
// (arriba-izquierda) en TODAS las celdas que tapa — leer cualquiera de esas
// celdas devuelve el mismo texto del título, no un valor vacío. Sin esto,
// una fila de título de bloque (combinada de B a K, por ejemplo) parece
// tener "contenido" en las columnas de SERIES/REPS/PESO/etc., y se confunde
// con una fila de ejercicio real.
function celdasEsclavas(ws: ExcelJS.Worksheet): Set<string> {
  const esclavas = new Set<string>();
  const rangos = (ws.model.merges ?? []) as string[];
  for (const rango of rangos) {
    const m = rango.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
    if (!m) continue;
    const colInicio = colALetraANumero(m[1]);
    const filaInicio = Number(m[2]);
    const colFin = colALetraANumero(m[3]);
    const filaFin = Number(m[4]);
    for (let f = filaInicio; f <= filaFin; f++) {
      for (let c = colInicio; c <= colFin; c++) {
        if (f === filaInicio && c === colInicio) continue; // la maestra no es esclava
        esclavas.add(`${f},${c}`);
      }
    }
  }
  return esclavas;
}

function colALetraANumero(letras: string): number {
  let n = 0;
  for (const ch of letras) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

function textoCelda(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "object") {
    const v = valor as { richText?: { text: string }[]; result?: unknown; text?: string };
    if (Array.isArray(v.richText)) return v.richText.map((r) => r.text).join("");
    if (v.result !== undefined) return textoCelda(v.result);
    if (typeof v.text === "string") return v.text;
    return "";
  }
  return String(valor).trim();
}

function numeroCelda(texto: string): number | null {
  const limpio = texto.replace(",", ".");
  if (!limpio || limpio === "—" || limpio === "-") return null;
  const n = Number(limpio.match(/-?\d+(\.\d+)?/)?.[0]);
  return Number.isFinite(n) ? n : null;
}

// Separa "8/8/8" o "8-8-8" en [8,8,8] (peso o reps distintos por serie) —
// null si no tiene ese formato, para no confundir con un número normal. La
// planilla vieja usaba "/" como separador; la 2027 pasó a usar "-".
function listaPorSerie(texto: string): number[] | null {
  const sep = texto.includes("/") ? "/" : texto.includes("-") ? "-" : null;
  if (!sep) return null;
  const partes = texto.split(sep).map((p) => numeroCelda(p));
  if (partes.length < 2 || partes.some((p) => p === null)) return null;
  return partes as number[];
}

// "c/l" (cada lado) era la marca de unilateral; la planilla 2027 usa "pl"
// (por lado) — se aceptan las dos.
function esUnilateral(texto: string): boolean {
  return /c\s*\/?\s*l\b/i.test(texto) || /\bpl\b/i.test(texto);
}

// Columna REPS: número normal, "5 c/l"/"5 pl" (unilateral), "8/8/8" o
// "8-8-8" (por serie), o "30''"/"30 seg"/"30\"" (tiempo en vez de reps).
function parsearRep(texto: string): { reps: number; repsSeries?: number[]; unilateral: boolean; tiempoSerie?: string } {
  if (!texto || texto === "—") return { reps: 0, unilateral: false };
  const unilateral = esUnilateral(texto);
  const esTiempo = /\d\s*(''|"|seg|s\b)/i.test(texto) && !texto.includes("/") && !unilateral;
  if (esTiempo) {
    return { reps: numeroCelda(texto) ?? 0, unilateral: false, tiempoSerie: texto };
  }
  const porSerie = listaPorSerie(texto);
  if (porSerie) return { reps: porSerie[0] ?? 0, repsSeries: porSerie, unilateral };
  return { reps: numeroCelda(texto) ?? 0, unilateral };
}

// Columna PESO: número normal, "7,5 c/l" (peso c/u — cada implemento),
// "corporal"/"corp" (peso corporal), "banda ..." (banda elástica), o
// "30/40/40/40" o "30-40-40-40" (peso distinto por serie).
function parsearKg(texto: string): {
  kg: number;
  pesosSeries?: number[];
  pesoCadaUno: boolean;
  cargaTipo?: EjercicioPlan["cargaTipo"];
  tipoCarga?: string;
} {
  if (!texto || texto === "—") return { kg: 0, pesoCadaUno: false };
  if (/^corp/i.test(texto)) return { kg: 0, pesoCadaUno: false, cargaTipo: "peso_corporal", tipoCarga: "Peso corporal" };
  if (/^banda/i.test(texto)) return { kg: 0, pesoCadaUno: false, cargaTipo: "banda", tipoCarga: texto };
  const pesoCadaUno = /c\s*\/?\s*l\b/i.test(texto);
  const porSerie = listaPorSerie(texto);
  if (porSerie) return { kg: porSerie[0] ?? 0, pesosSeries: porSerie, pesoCadaUno };
  return { kg: numeroCelda(texto) ?? 0, pesoCadaUno };
}

function celda(ws: ExcelJS.Worksheet, esclavas: Set<string>, row: number, col: number): string {
  if (esclavas.has(`${row},${col}`)) return "";
  return textoCelda(ws.getCell(row, col).value);
}

// Busca una etiqueta (ej. "Objetivo principal") en una hoja y devuelve lo
// que hay una fila más abajo, en la misma columna — mismo patrón que usa
// la hoja "MI PLAN" para todos sus datos (fila de etiquetas, fila de
// valores debajo). Acotado a un rango razonable de filas/columnas.
function buscarValorBajoEtiqueta(ws: ExcelJS.Worksheet, esclavas: Set<string>, etiqueta: RegExp): string {
  const maxRow = Math.min(ws.rowCount || 0, 60);
  const maxCol = Math.min(ws.columnCount || 0, 20);
  for (let r = 1; r <= maxRow; r++) {
    for (let c = 1; c <= maxCol; c++) {
      if (etiqueta.test(celda(ws, esclavas, r, c))) {
        return celda(ws, esclavas, r + 1, c);
      }
    }
  }
  return "";
}

// Agrega texto a la nota de un ejercicio sin pisar lo que ya tenía.
function agregarNota(ej: EjercicioPlan, texto: string) {
  if (!texto) return;
  ej.notaReps = ej.notaReps ? `${ej.notaReps} · ${texto}` : texto;
}

function parsearDia(
  ws: ExcelJS.Worksheet,
  esclavas: Set<string>,
  row: number,
  colInicio: number,
  filaHasta: number,
  label: string,
  foco: string
): DiaPlan {
  const bloques: BloquePlan[] = [];
  let bloqueActual: BloquePlan | null = null;
  let ultimoEjercicio: EjercicioPlan | null = null;
  // Si el encabezado de columnas del bloque actual dice "RPE:"/"RIR:" (dos
  // columnas separadas, bloques de fuerza) en vez de "Indicaciones:"
  // (combinada en una sola, bloques de calentamiento/pliometría) — define a
  // qué campo va offset 8/9 de cada ejercicio de este bloque.
  let bloqueEsFuerza = false;

  const cerrarBloque = () => {
    if (bloqueActual && bloqueActual.exercises.length > 0) bloques.push(bloqueActual);
    bloqueActual = null;
  };

  for (let r = row + 1; r <= filaHasta; r++) {
    // offset 0 = "N°:" o el número del ejercicio, o el título del bloque
    // (combinado a lo ancho de todo el día). offset 1 = nombre del
    // ejercicio (combinado 4 columnas) o "Comentarios:"/"EJERCICIO:".
    // offset 5/6/7 = SERIES/REPS/PESO. offset 8/9 = "Indicaciones:"
    // (combinadas en una sola) en bloques de calentamiento, o RPE/RIR por
    // separado en bloques de fuerza.
    const numero = celda(ws, esclavas, r, colInicio);
    const nombre = celda(ws, esclavas, r, colInicio + 1);
    const series = celda(ws, esclavas, r, colInicio + 5);
    const reps = celda(ws, esclavas, r, colInicio + 6);
    const peso = celda(ws, esclavas, r, colInicio + 7);
    const extra1 = celda(ws, esclavas, r, colInicio + 8);
    const extra2 = celda(ws, esclavas, r, colInicio + 9);

    const restoVacio = !series && !reps && !peso && !extra1 && !extra2;

    if (!numero && !nombre && restoVacio) continue; // fila en blanco

    if (/^N°/.test(numero) || nombre.toUpperCase() === "EJERCICIO:" || nombre.toUpperCase() === "EJERCICIO") {
      bloqueEsFuerza = /^RPE/i.test(extra1);
      continue; // encabezado de columnas del bloque
    }

    if (numero && !nombre && restoVacio) {
      // Título de bloque nuevo (ej. "Calentamiento - Movilidad", "Bloque 1
      // - Fuerza - Hipertrofia") — combinado a lo ancho de todo el día, así
      // que solo tiene contenido en offset 0.
      cerrarBloque();
      bloqueActual = { id: crypto.randomUUID(), title: numero, exercises: [] };
      bloqueEsFuerza = false;
      continue;
    }

    if (/^Comentarios:?$/i.test(nombre)) {
      // El comentario libre del ejercicio anterior queda tipeado en la
      // columna SERIES de esta fila (ej. "Hice opción B").
      if (ultimoEjercicio) agregarNota(ultimoEjercicio, series);
      continue;
    }

    if (/^Tempo:?$/i.test(series)) {
      // Fila de Tempo/Descanso del ejercicio anterior — reps=tempo,
      // peso="Descanso:", extra1=valor del descanso. Si el nombre trae
      // además "*Opción B: ..." (ejercicio alternativo usado), se agrega
      // como nota aparte.
      if (nombre.startsWith("*") && ultimoEjercicio) agregarNota(ultimoEjercicio, nombre.replace(/^\*/, "").trim());
      if (ultimoEjercicio) {
        if (reps) ultimoEjercicio.tut = reps;
        if (extra1) ultimoEjercicio.descanso = extra1;
      }
      continue;
    }

    if (nombre.startsWith("*")) {
      // "*Opción B: ..." suelto (sin ir pegado a la fila de Tempo).
      if (ultimoEjercicio) agregarNota(ultimoEjercicio, nombre.replace(/^\*/, "").trim());
      continue;
    }

    if (!numero || !nombre) {
      // Sin número Y nombre de ejercicio al mismo tiempo, pero con algo en
      // SERIES/REPS/PESO: es la fila de "lo realizado" (relleno amarillo)
      // del ejercicio anterior — Plan es lo planificado, no la sesión
      // real, así que se ignora.
      continue;
    }

    // Fila de ejercicio (lo planificado).
    if (!bloqueActual) bloqueActual = { id: crypto.randomUUID(), title: "Bloque", exercises: [] };
    const repInfo = parsearRep(reps);
    const kgInfo = parsearKg(peso);
    const rpe = bloqueEsFuerza ? extra1 : "";
    const rir = bloqueEsFuerza ? extra2 : "";
    const indicaciones = !bloqueEsFuerza ? [extra1, extra2].filter(Boolean).join(" ") : "";

    const ejercicio: EjercicioPlan = {
      id: crypto.randomUUID(),
      nombre,
      series: numeroCelda(series) ?? 1,
      reps: repInfo.reps,
      kg: kgInfo.kg,
      link: "",
      rpe: rpe === "—" ? "" : rpe,
      rir: rir === "—" ? "" : rir,
      tut: "",
      descanso: "",
      comentarioCliente: "",
      unilateral: repInfo.unilateral || undefined,
      pesoCadaUno: kgInfo.pesoCadaUno || undefined,
      ...(repInfo.repsSeries ? { repsSeries: repInfo.repsSeries } : {}),
      ...(kgInfo.pesosSeries ? { pesosSeries: kgInfo.pesosSeries } : {}),
      ...(repInfo.tiempoSerie ? { tiempoSerie: repInfo.tiempoSerie, cargaTipo: "tiempo" as const } : {}),
      ...(kgInfo.cargaTipo ? { cargaTipo: kgInfo.cargaTipo, tipoCarga: kgInfo.tipoCarga } : {}),
      ...(indicaciones ? { notaReps: indicaciones } : {}),
    };
    bloqueActual.exercises.push(ejercicio);
    ultimoEjercicio = ejercicio;
  }
  cerrarBloque();

  return { id: crypto.randomUUID(), label, foco, bloques };
}

export async function parsearRutinaExcel(buffer: Buffer): Promise<RutinaExcelResultado> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const ws = wb.worksheets.find((s) => /plani/i.test(s.name));
  if (!ws) throw new Error('No encontré una hoja con "Plani" en el nombre dentro de este Excel.');

  const esclavas = celdasEsclavas(ws);

  // Objetivo/mesociclo: en la planilla 2027 se mudaron a la hoja "MI PLAN"
  // ("Objetivo principal", fila de etiqueta + valor debajo) — si no existe
  // esa hoja (formato viejo), se cae a las celdas fijas de siempre.
  const wsMiPlan = wb.worksheets.find((s) => /mi\s*plan/i.test(s.name));
  let objetivo = "";
  let mesociclo = "";
  if (wsMiPlan) {
    const esclavasMiPlan = celdasEsclavas(wsMiPlan);
    objetivo = buscarValorBajoEtiqueta(wsMiPlan, esclavasMiPlan, /objetivo principal/i);
  } else {
    objetivo = celda(ws, esclavas, 2, 3);
    mesociclo = celda(ws, esclavas, 4, 3);
  }
  mesociclo = mesociclo || "Importado desde Excel";

  // `actualRowCount`/`actualColumnCount` pueden quedar desactualizados
  // (el `<dimension>` guardado en el XML no siempre refleja el contenido
  // real, sobre todo en hojas editadas muchas veces) — recorrer todas las
  // filas/celdas con contenido da el límite real, no el que dice la
  // planilla.
  let maxRow = 0;
  let maxCol = 0;
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    maxRow = Math.max(maxRow, rowNumber);
    row.eachCell({ includeEmpty: false }, (_cell, colNumber) => {
      maxCol = Math.max(maxCol, colNumber);
    });
  });

  // Encuentra las filas "SEMANA N" — cada una marca el inicio de una
  // semana; el fin es la siguiente (o el final de la hoja).
  const filasSemana: { row: number; numero: number }[] = [];
  for (let r = 1; r <= maxRow; r++) {
    const m = celda(ws, esclavas, r, 2).match(RE_SEMANA);
    if (m) filasSemana.push({ row: r, numero: Number(m[1]) });
  }
  if (filasSemana.length === 0) {
    throw new Error('No encontré ninguna fila "SEMANA" en la hoja — revisá que sea el mismo formato de siempre.');
  }

  const semanas: RutinaExcelResultado["semanas"] = [];

  filasSemana.forEach((semana, i) => {
    const filaHasta = (filasSemana[i + 1]?.row ?? maxRow + 1) - 1;
    // Dentro del rango de filas de esta semana, busca cada "DÍA N" y en qué
    // columna empieza su bloque — las celdas combinadas ya se leen vacías
    // en las columnas que tapan (ver celdasEsclavas), así que alcanza con
    // recorrer columna por columna sin asumir un ancho fijo de bloque.
    const diasEncontrados: { row: number; col: number; numero: number; foco: string }[] = [];
    for (let r = semana.row; r <= filaHasta; r++) {
      for (let c = 2; c <= maxCol; c++) {
        const m = celda(ws, esclavas, r, c).match(RE_DIA);
        if (m) diasEncontrados.push({ row: r, col: c, numero: Number(m[1]), foco: (m[2] || "").trim() });
      }
      if (diasEncontrados.length > 0) break; // ya encontramos la fila de títulos de día
    }

    const dias = diasEncontrados.map((d) =>
      parsearDia(ws, esclavas, d.row, d.col, filaHasta, `Día ${d.numero}`, d.foco)
    );
    semanas.push({ numero: semana.numero, dias });
  });

  return { objetivo, mesociclo, semanas };
}
