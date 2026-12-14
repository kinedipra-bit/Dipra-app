import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Cita, Cliente, PlanSemana, EjercicioBiblioteca, Sesion, PlantillaRutina } from "@/lib/dipra/types";
import { PlanView } from "./PlanView";

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: cliente },
    { data: semanas, error: semanasError },
    { data: biblioteca },
    { data: sesiones },
    { data: citas },
    { data: plantillas },
  ] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).single<Cliente>(),
    supabase.from("plan_semanas").select("*").eq("client_id", id).order("numero").returns<PlanSemana[]>(),
    supabase
      .from("biblioteca_ejercicios")
      .select("id, nombre, link")
      .order("nombre")
      .returns<EjercicioBiblioteca[]>(),
    supabase.from("sesiones").select("*").eq("client_id", id).returns<Sesion[]>(),
    supabase
      .from("citas")
      .select("fecha, hora, dia_plan_label")
      .eq("client_id", id)
      .returns<Pick<Cita, "fecha" | "hora" | "dia_plan_label">[]>(),
    // Plantillas disponibles para este cliente: las generales (cliente_id
    // null) más las guardadas específicamente para él.
    supabase
      .from("plantillas_rutina")
      .select("*")
      .or(`cliente_id.is.null,cliente_id.eq.${id}`)
      .order("created_at", { ascending: false })
      .returns<PlantillaRutina[]>(),
  ]);

  if (!cliente) notFound();

  // Si la consulta de plan_semanas falló (ej. problema transitorio de
  // conexión con la base), antes se trataba igual que "no tiene ninguna
  // semana" (semanas ?? []) — mostrando el mismo mensaje que si el cliente
  // de verdad no tuviera plan cargado, por más que sus semanas siguieran
  // intactas en la base. Eso generaba sustos de "se perdió todo" que en
  // realidad eran solo un error de red/consulta pasajero.
  if (semanasError) {
    return (
      <div className="dp-surface flex flex-col items-center gap-3 rounded-2xl p-10 text-center shadow-sm">
        <p className="dp-alert text-sm font-medium">
          ⚠ No se pudo cargar el plan de este cliente ({semanasError.message}).
        </p>
        <p className="dp-muted text-sm">Sus semanas siguen en la base — recargá la página para reintentar.</p>
      </div>
    );
  }

  return (
    <PlanView
      clienteId={cliente.id}
      fms={cliente.fms}
      nivelPliometriaInicial={cliente.nivel_pliometria}
      portalHabilitado={cliente.portal_habilitado}
      semanaActivaId={cliente.semana_activa_id}
      semanasIniciales={semanas ?? []}
      bibliotecaInicial={biblioteca ?? []}
      sesiones={sesiones ?? []}
      citas={citas ?? []}
      plantillasIniciales={plantillas ?? []}
    />
  );
}
