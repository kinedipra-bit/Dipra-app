import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { calcularFinalesFms, totalFms, imc } from "@/lib/dipra/calc";
import { PILARES_DESCRIPTIVOS_CAMPOS, ALICIA_CAMPOS } from "@/lib/dipra/constants";
import type {
  BateriaAdultoMayorEntry,
  Cliente,
  ComposicionCorporalEntry,
  EpisodioHistorialEntry,
  EvaluacionCustomEntry,
  FmsHistorialEntry,
  MetricaExtra,
  PrHistorialEntry,
  PruebaEspecialEntry,
} from "@/lib/dipra/types";
import { METRICS } from "../evolucion/metricas";

// Todos los positivos del último registro de pruebas especiales, en vez de
// un aviso genérico de "algún test dio positivo" — así se ve de entrada
// cuáles exactamente, sin tener que abrir Evaluación.
function positivosPruebaEspecial(p: PruebaEspecialEntry): string[] {
  const out: string[] = [];
  const add = (cond: boolean, label: string) => {
    if (cond) out.push(label);
  };
  add(p.hombro_arco_doloroso_der, "Arco doloroso (der)");
  add(p.hombro_arco_doloroso_izq, "Arco doloroso (izq)");
  add(p.neer_der, "Neer (der)");
  add(p.neer_izq, "Neer (izq)");
  add(p.jobe_der, "Jobe (der)");
  add(p.jobe_izq, "Jobe (izq)");
  add(p.hawkins_der, "Hawkins (der)");
  add(p.hawkins_izq, "Hawkins (izq)");
  add(p.aslr_pie_der, "ASLR de pie (der)");
  add(p.aslr_pie_izq, "ASLR de pie (izq)");
  add(p.rotacion_toracica_dolor_der, "Rotación torácica c/dolor (der)");
  add(p.rotacion_toracica_dolor_izq, "Rotación torácica c/dolor (izq)");
  return out;
}

// Último valor > 0 registrado de cada métrica (fija o personalizada) en
// TODO el historial — no solo la fila más reciente, porque cada visita de
// client_pr_historial solo trae cargada la métrica que se tomó ESE día
// (el resto queda en 0, ver crearPrHistorial en Sesiones): quedarse con un
// solo registro mostraba vacío apenas la última visita tomó una métrica
// distinta a las anteriores. 0 = "no se tomó esta vez", mismo criterio que
// ya usa MetricTimeline para no confundir "sin dato" con "valor cero".
interface ValorMetrica {
  label: string;
  valor: number;
  fecha: string;
}
function valoresRecientesPorMetrica(hist: PrHistorialEntry[], extras: MetricaExtra[]): ValorMetrica[] {
  const porOrden = [...hist].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const resultado: ValorMetrica[] = [];
  for (const m of METRICS) {
    const hit = porOrden.find((h) => Number(h[m.key]) > 0);
    if (hit) resultado.push({ label: m.label, valor: Number(hit[m.key]), fecha: hit.fecha });
  }
  for (const ex of extras) {
    const hit = porOrden.find((h) => Number(h.extra?.[ex.id]) > 0);
    if (hit) resultado.push({ label: ex.label, valor: Number(hit.extra[ex.id]), fecha: hit.fecha });
  }
  return resultado;
}

function fmtFecha(f: string | null | undefined) {
  if (!f) return null;
  const d = new Date(f + "T00:00:00");
  return isNaN(d.getTime())
    ? f
    : d.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "2-digit" });
}

function Card({
  titulo,
  href,
  children,
}: {
  titulo: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="dp-surface flex flex-col gap-2 rounded-2xl p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium dp-text-heading">{titulo}</h2>
        <Link href={href} className="dp-text-brand shrink-0 text-xs font-medium hover:underline">
          Ver más →
        </Link>
      </div>
      {children}
    </section>
  );
}

export default async function ResumenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: cliente },
    { data: episodio },
    { data: composicion },
    { data: fms },
    { data: pruebaEspecial },
    { data: evaluacionesCustom },
    { data: rendimientoHist },
    { data: metricasExtra },
    { data: bateria },
  ] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).single<Cliente>(),
    supabase
      .from("client_episodios_historial")
      .select("*")
      .eq("client_id", id)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle<EpisodioHistorialEntry>(),
    supabase
      .from("client_composicion_corporal")
      .select("*")
      .eq("client_id", id)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle<ComposicionCorporalEntry>(),
    supabase
      .from("client_fms_historial")
      .select("*")
      .eq("client_id", id)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle<FmsHistorialEntry>(),
    supabase
      .from("client_pruebas_especiales_historial")
      .select("*")
      .eq("client_id", id)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle<PruebaEspecialEntry>(),
    supabase
      .from("client_evaluaciones_custom")
      .select("*")
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .returns<EvaluacionCustomEntry[]>(),
    supabase
      .from("client_pr_historial")
      .select("*")
      .eq("client_id", id)
      .order("fecha", { ascending: false })
      .returns<PrHistorialEntry[]>(),
    supabase
      .from("metricas_rendimiento_extra")
      .select("*")
      .or(`cliente_id.is.null,cliente_id.eq.${id}`)
      .returns<MetricaExtra[]>(),
    supabase
      .from("client_bateria_adulto_mayor")
      .select("*")
      .eq("client_id", id)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle<BateriaAdultoMayorEntry>(),
  ]);

  if (!cliente) notFound();

  const valoresRendimiento = valoresRecientesPorMetrica(rendimientoHist ?? [], metricasExtra ?? []);

  const pilaresConContenido = PILARES_DESCRIPTIVOS_CAMPOS.filter(
    (p) => cliente.pilares[p.key as keyof typeof cliente.pilares]?.trim()
  );
  const fmsTotal = fms ? totalFms(calcularFinalesFms(fms.fms)) : null;
  const aliciaConContenido = episodio
    ? ALICIA_CAMPOS.filter((c) => episodio.dolor_alicia[c.key]?.trim())
    : [];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card titulo="Datos básicos" href={`/clientes/${id}/ficha`}>
        <p className="dp-body text-sm">
          {cliente.categoria || "Sin categoría"}
          {cliente.ocupacion && ` · ${cliente.ocupacion}`}
        </p>
        {cliente.objetivo && <p className="dp-muted text-xs">Objetivo: {cliente.objetivo}</p>}
        <p className="dp-muted text-xs">Cliente desde {fmtFecha(cliente.inicio)}</p>
      </Card>

      <Card titulo="Pilares del rendimiento" href={`/clientes/${id}/evaluacion`}>
        {pilaresConContenido.length === 0 ? (
          <p className="dp-muted text-xs">Sin cargar todavía.</p>
        ) : (
          <div className="flex flex-col gap-1">
            {pilaresConContenido.map((p) => (
              <p key={p.key} className="dp-body text-xs">
                <span className="font-medium">{p.label}:</span>{" "}
                <span className="dp-muted">
                  {cliente.pilares[p.key as keyof typeof cliente.pilares].slice(0, 80)}
                </span>
              </p>
            ))}
          </div>
        )}
      </Card>

      <Card titulo="Último episodio · Motivo de consulta (ALICIA)" href={`/clientes/${id}/evaluacion`}>
        {!episodio ? (
          <p className="dp-muted text-xs">Sin episodios registrados todavía.</p>
        ) : (
          <>
            <p className="dp-muted font-mono text-[11px]">{fmtFecha(episodio.fecha)}</p>
            {episodio.motivo_consulta && <p className="dp-body text-sm">{episodio.motivo_consulta}</p>}
            {aliciaConContenido.length > 0 && (
              <p className="dp-muted text-xs">
                {aliciaConContenido.map((c) => `${c.label}: ${episodio.dolor_alicia[c.key]}`).join(" · ")}
              </p>
            )}
          </>
        )}
      </Card>

      <Card titulo="Diagnóstico kinésico" href={`/clientes/${id}/evaluacion`}>
        {cliente.diagnostico_kinesico ? (
          <p className="dp-body text-sm">{cliente.diagnostico_kinesico}</p>
        ) : (
          <p className="dp-muted text-xs">Sin diagnóstico cargado.</p>
        )}
      </Card>

      <Card titulo="Composición corporal" href={`/clientes/${id}/evaluacion?tab=composicion`}>
        {!composicion ? (
          <p className="dp-muted text-xs">Sin mediciones registradas todavía.</p>
        ) : (
          <>
            <p className="dp-muted font-mono text-[11px]">{fmtFecha(composicion.fecha)}</p>
            <p className="dp-body text-sm">
              {composicion.peso ?? "—"} kg · {composicion.talla ?? "—"} cm
              {composicion.talla && composicion.peso && ` · IMC ${imc(composicion.talla, composicion.peso)}`}
              {composicion.grasa_pct !== null && ` · ${composicion.grasa_pct}% grasa`}
            </p>
          </>
        )}
      </Card>

      <Card titulo="FMS" href={`/clientes/${id}/evaluacion?tab=movilidad`}>
        {!fms ? (
          <p className="dp-muted text-xs">Sin evaluaciones FMS todavía.</p>
        ) : (
          <>
            <p className="dp-muted font-mono text-[11px]">{fmtFecha(fms.fecha)}</p>
            <p className="dp-body text-sm">
              {fmsTotal}
              <span className="dp-muted"> / 21</span>
            </p>
          </>
        )}
      </Card>

      <Card titulo="Pruebas especiales" href={`/clientes/${id}/evaluacion?tab=movilidad`}>
        {!pruebaEspecial ? (
          <p className="dp-muted text-xs">Sin pruebas especiales todavía.</p>
        ) : (
          <>
            <p className="dp-muted font-mono text-[11px]">{fmtFecha(pruebaEspecial.fecha)}</p>
            {(pruebaEspecial.tobillo_der_color || pruebaEspecial.tobillo_izq_color) && (
              <p className="dp-body text-xs">
                Tobillo: {pruebaEspecial.tobillo_der_color ?? "—"} / {pruebaEspecial.tobillo_izq_color ?? "—"}
              </p>
            )}
            {(() => {
              const positivos = positivosPruebaEspecial(pruebaEspecial);
              return positivos.length > 0 ? (
                <p className="dp-alert text-xs">⚠ Positivo: {positivos.join(" · ")}</p>
              ) : (
                <p className="dp-muted text-xs">Sin hallazgos positivos en el último registro.</p>
              );
            })()}
          </>
        )}
      </Card>

      <Card titulo="Pruebas especiales adicionales" href={`/clientes/${id}/evaluacion?tab=movilidad`}>
        {!evaluacionesCustom || evaluacionesCustom.length === 0 ? (
          <p className="dp-muted text-xs">Sin evaluaciones específicas todavía.</p>
        ) : (
          <div className="flex flex-col gap-1">
            {evaluacionesCustom.slice(0, 3).map((e) => (
              <p key={e.id} className="dp-body text-xs">
                <span className="font-medium">{e.nombre || "(sin nombre)"}:</span>{" "}
                <span className="dp-muted">{e.resultado || "—"}</span>
              </p>
            ))}
            {evaluacionesCustom.length > 3 && (
              <p className="dp-muted text-xs">+ {evaluacionesCustom.length - 3} más</p>
            )}
          </div>
        )}
      </Card>

      {bateria && (
        <Card titulo="Batería adulto mayor" href={`/clientes/${id}/evaluacion?tab=rendimiento`}>
          <p className="dp-muted font-mono text-[11px]">{fmtFecha(bateria.fecha)}</p>
          <p className="dp-body text-sm">
            TUG {bateria.tug_segundos ?? "—"}s · Marcha {bateria.velocidad_marcha_mseg ?? "—"} m/s
          </p>
        </Card>
      )}

      <Card titulo="Rendimiento" href={`/clientes/${id}/evolucion`}>
        {valoresRendimiento.length === 0 ? (
          <p className="dp-muted text-xs">Sin registros de rendimiento todavía.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {valoresRendimiento.map((v) => (
              <span key={v.label} className="dp-bg-faint rounded-lg px-2 py-1 text-xs">
                <span className="dp-body font-medium">{v.label}:</span> {v.valor}
                <span className="dp-muted"> ({fmtFecha(v.fecha)})</span>
              </span>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
