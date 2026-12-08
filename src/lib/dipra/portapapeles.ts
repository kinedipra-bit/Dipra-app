import type { BloquePlan } from "./types";

// "Copiar día" / "Pegar día" usando el portapapeles del navegador — permite
// copiar los bloques/ejercicios de un día armado en Plan, Sesiones, Tareas o
// Grupos y pegarlos en cualquier otro lado (otro día, otro cliente, otra
// sección), ya que el portapapeles del sistema no depende de en qué cliente
// o pestaña esté parado el profesional. Se marca con `marca` para no pegar
// por error texto copiado de otro lado que no sea un día de DIPRA.
const MARCA = "dipra-bloques-v1";

interface PortapapelesPayload {
  marca: typeof MARCA;
  bloques: BloquePlan[];
}

function esBloquePlanValido(b: unknown): b is BloquePlan {
  return (
    !!b &&
    typeof b === "object" &&
    typeof (b as BloquePlan).title === "string" &&
    Array.isArray((b as BloquePlan).exercises)
  );
}

export async function copiarBloquesAlPortapapeles(bloques: BloquePlan[]): Promise<boolean> {
  try {
    const payload: PortapapelesPayload = { marca: MARCA, bloques };
    await navigator.clipboard.writeText(JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export async function leerBloquesDelPortapapeles(): Promise<BloquePlan[] | null> {
  try {
    const texto = await navigator.clipboard.readText();
    const data = JSON.parse(texto);
    if (data?.marca !== MARCA || !Array.isArray(data.bloques) || !data.bloques.every(esBloquePlanValido)) {
      return null;
    }
    return data.bloques as BloquePlan[];
  } catch {
    return null;
  }
}

// IDs nuevos en todo el árbol al pegar — evita que choquen con los ids del
// día/bloques de origen (mismo criterio que ya se usaba para "Copiar día"
// dentro de la misma semana).
export function clonarBloquesConNuevosIds(bloques: BloquePlan[]): BloquePlan[] {
  return bloques.map((b) => ({
    ...b,
    id: crypto.randomUUID(),
    exercises: b.exercises.map((e) => ({ ...e, id: crypto.randomUUID() })),
  }));
}
