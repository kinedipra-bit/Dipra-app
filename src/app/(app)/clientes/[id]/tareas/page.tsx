import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { CheckinDiario, EjercicioBiblioteca, IndicacionPdfEntry, TareaCheckin } from "@/lib/dipra/types";
import { obtenerOCrearPlanKine } from "./actions";
import { KinePlanView } from "./KinePlanView";

function hace30Dias() {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().slice(0, 10);
}

export default async function TareasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  // obtenerOCrearPlanKine puede tirar si la consulta a plan_kine falla por
  // un problema transitorio (ver nota en esa función) — sin este try/catch,
  // eso tiraba abajo toda la página con el error genérico de Next.js en vez
  // de un mensaje claro de que fue un problema de carga, no que se haya
  // perdido el plan.
  let plan;
  try {
    plan = await obtenerOCrearPlanKine(id);
  } catch (e) {
    return (
      <div className="dp-surface flex flex-col items-center gap-3 rounded-2xl p-10 text-center shadow-sm">
        <p className="dp-alert text-sm font-medium">
          ⚠ No se pudo cargar las tareas de este cliente ({e instanceof Error ? e.message : "error desconocido"}).
        </p>
        <p className="dp-muted text-sm">Sus datos siguen en la base — recargá la página para reintentar.</p>
      </div>
    );
  }

  const [{ data: cliente }, { data: biblioteca }, { data: checkins }, { data: checkinsDiarios }, { data: indicacionesPdfs }] =
    await Promise.all([
      supabase.from("clients").select("portal_habilitado").eq("id", id).single<{ portal_habilitado: boolean }>(),
      supabase.from("biblioteca_ejercicios").select("id, nombre, link").order("nombre").returns<EjercicioBiblioteca[]>(),
      supabase
        .from("client_tareas_checkins")
        .select("*")
        .eq("client_id", id)
        .gte("fecha", hace30Dias())
        .order("fecha", { ascending: false })
        .returns<TareaCheckin[]>(),
      supabase
        .from("client_checkins_diarios")
        .select("*")
        .eq("client_id", id)
        .gte("fecha", hace30Dias())
        .order("fecha", { ascending: false })
        .returns<CheckinDiario[]>(),
      supabase
        .from("client_indicaciones_pdfs")
        .select("*")
        .eq("client_id", id)
        .order("created_at", { ascending: false })
        .returns<IndicacionPdfEntry[]>(),
    ]);

  if (!cliente) notFound();

  const indicacionesPdfsConUrl = (indicacionesPdfs ?? []).map((p) => ({
    ...p,
    url: supabase.storage.from("indicaciones").getPublicUrl(p.path).data.publicUrl,
  }));

  return (
    <KinePlanView
      clienteId={id}
      planInicial={plan}
      portalHabilitado={cliente.portal_habilitado}
      bibliotecaInicial={biblioteca ?? []}
      indicacionesPdfsIniciales={indicacionesPdfsConUrl}
      checkins={checkins ?? []}
      checkinsDiarios={checkinsDiarios ?? []}
    />
  );
}
