"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { mandarPushACliente } from "@/lib/push";
import type { DiaPlan, IndicacionPdfEntry, PlanKine } from "@/lib/dipra/types";

// Aviso push al compartir — best-effort, ver la misma nota en
// clientes/[id]/plan/actions.ts (avisarSemanaProgramada): nunca debe
// romper el compartir en sí.
async function avisarTareasProgramadas(supabase: Awaited<ReturnType<typeof createClient>>, clienteId: string) {
  try {
    const { data: cliente } = await supabase
      .from("clients")
      .select("nombre, portal_token")
      .eq("id", clienteId)
      .single<{ nombre: string; portal_token: string }>();
    if (!cliente) return;
    const primerNombre = cliente.nombre.trim().split(" ")[0] || cliente.nombre;
    await mandarPushACliente(clienteId, {
      title: "Tus tareas fueron actualizadas 💪",
      body: `${primerNombre}, tu profesional actualizó tu plan de kinesiología — entrá a verlo.`,
      url: `/portal/${cliente.portal_token}/tareas`,
    });
  } catch {
    // Silencioso a propósito.
  }
}

// El plan de kine es 1 fila por cliente (sin semanas) — se crea recién al
// primer acceso a la pestaña "Tareas", no de antemano.
export async function obtenerOCrearPlanKine(clienteId: string): Promise<PlanKine> {
  const supabase = await createClient();
  const { data: existente, error: errorLectura } = await supabase
    .from("plan_kine")
    .select("*")
    .eq("client_id", clienteId)
    .maybeSingle<PlanKine>();
  // maybeSingle() devuelve error:null cuando legítimamente no hay fila
  // todavía (recién primer acceso a Tareas) — un error acá es otra cosa (ej.
  // problema transitorio de red/conexión) y hay que avisarlo, no tratarlo
  // igual que "no existe" e intentar crear una fila nueva encima de la que
  // ya tiene el cliente.
  if (errorLectura) throw new Error(errorLectura.message);
  if (existente) return existente;

  const { data: creado, error } = await supabase
    .from("plan_kine")
    .insert({ client_id: clienteId, dias: [] })
    .select("*")
    .single<PlanKine>();
  if (error) throw new Error(error.message);
  return creado;
}

// Para "Copiar desde el plan de fuerza": trae los días del borrador actual
// de la semana activa de fuerza (no hace falta que esté compartida — el
// profesional está copiando su propio trabajo, no lo que ve el cliente).
export async function obtenerDiasFuerza(clienteId: string): Promise<DiaPlan[]> {
  const supabase = await createClient();
  const { data: cliente } = await supabase
    .from("clients")
    .select("semana_activa_id")
    .eq("id", clienteId)
    .single<{ semana_activa_id: string | null }>();
  if (!cliente?.semana_activa_id) return [];

  const { data: semana } = await supabase
    .from("plan_semanas")
    .select("dias")
    .eq("id", cliente.semana_activa_id)
    .single<{ dias: DiaPlan[] }>();
  return semana?.dias ?? [];
}

export async function guardarPlanKine(clienteId: string, dias: DiaPlan[]) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("plan_kine")
    // Cualquier guardado es borrador — el cliente sigue viendo la última
    // versión compartida hasta que se comparta de nuevo.
    .update({ dias, cambios_sin_compartir: true })
    .eq("client_id", clienteId);
  if (error) throw new Error(error.message);
  revalidatePath(`/clientes/${clienteId}/tareas`);
}

// "Compartir": copia el borrador actual (`dias`) a lo que el cliente
// realmente ve (`dias_publicado`). Se lee primero porque el cliente de
// Supabase no soporta "columna = otra_columna" en un solo update.
export async function compartirPlanKine(clienteId: string) {
  const supabase = await createClient();
  const { data: actual, error: errorLectura } = await supabase
    .from("plan_kine")
    .select("dias")
    .eq("client_id", clienteId)
    .single<{ dias: DiaPlan[] }>();
  if (errorLectura || !actual) throw new Error(errorLectura?.message ?? "Plan no encontrado");

  const { error } = await supabase
    .from("plan_kine")
    .update({
      dias_publicado: actual.dias,
      publicado_at: new Date().toISOString(),
      cambios_sin_compartir: false,
    })
    .eq("client_id", clienteId);
  if (error) throw new Error(error.message);
  revalidatePath(`/clientes/${clienteId}/tareas`);
  await avisarTareasProgramadas(supabase, clienteId);
}

// Indicaciones para el cliente (texto + PDF opcional) — independiente del
// borrador/compartir de `dias`: se guarda y se ve de inmediato en el
// portal, no hace falta "Compartir" (es contenido informativo, no el plan
// de ejercicios en sí).
export async function actualizarIndicacionesTexto(clienteId: string, texto: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("plan_kine")
    .update({ indicaciones_texto: texto })
    .eq("client_id", clienteId);
  if (error) throw new Error(error.message);
  revalidatePath(`/clientes/${clienteId}/tareas`);
}

// Vercel tiene un techo duro de ~4.5 MB para el body de una función
// serverless — pasar el PDF entero por un Server Action (como antes) lo
// hacía fallar mucho antes del límite que quisiéramos poner nosotros en
// código. Por eso el archivo en sí se sube DIRECTO del navegador a Storage
// (ver subirPdf en KinePlanView.tsx, usando el cliente de Supabase del
// browser) y acá solo llega el path/nombre ya subidos, para dejar la fila
// en client_indicaciones_pdfs — este Server Action nunca ve los bytes del
// archivo, así que no tiene ningún límite de tamaño propio (el límite real
// queda en el bucket de Storage, ver migración 0039).
//
// Antes se subía siempre al mismo path ("<client>/indicaciones.pdf"), así
// que un PDF nuevo pisaba al anterior — ahora cada uno tiene su propio
// nombre de archivo en Storage y su propia fila en
// client_indicaciones_pdfs, así se pueden tener varios a la vez (ej. un
// informe médico/imagenología junto con las indicaciones post-sesión).
// No tira excepción: un throw acá cruza el límite de Server Action y en
// producción Next.js lo reemplaza por un error genérico sin mensaje (y sin
// try/catch del lado del cliente, tira abajo toda la página) — devuelve
// {ok,error} para poder mostrar el motivo real.
export async function registrarIndicacionesPdf(
  clienteId: string,
  path: string,
  nombre: string
): Promise<{ ok: true; data: IndicacionPdfEntry } | { ok: false; error: string }> {
  try {
    // El path lo arma el browser como `${clienteId}/${uuid}.pdf` — este
    // chequeo evita que, por un bug del lado del cliente, se registre acá
    // un path subido para otro cliente.
    if (!path.startsWith(`${clienteId}/`)) return { ok: false, error: "Path inválido." };

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("client_indicaciones_pdfs")
      .insert({ client_id: clienteId, path, nombre })
      .select("*")
      .single<IndicacionPdfEntry>();
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/clientes/${clienteId}/tareas`);
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo registrar el PDF." };
  }
}

export async function eliminarIndicacionesPdf(
  clienteId: string,
  id: string,
  path: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const supabase = await createClient();
    await supabase.storage.from("indicaciones").remove([path]);

    const { error } = await supabase
      .from("client_indicaciones_pdfs")
      .delete()
      .eq("id", id)
      .eq("client_id", clienteId);
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/clientes/${clienteId}/tareas`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo eliminar el PDF." };
  }
}
