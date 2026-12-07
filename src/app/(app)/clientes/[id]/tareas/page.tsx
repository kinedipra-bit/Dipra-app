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

  const [plan, { data: cliente }, { data: biblioteca }, { data: checkins }, { data: checkinsDiarios }, { data: indicacionesPdfs }] =
    await Promise.all([
      obtenerOCrearPlanKine(id),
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
