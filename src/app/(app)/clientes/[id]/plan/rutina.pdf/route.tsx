import { renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import type { DiaPlan } from "@/lib/dipra/types";
import { RutinaPdfDocument } from "../../tareas/RutinaPdfDocument";

// Mismo documento que el PDF de Tareas (RutinaPdfDocument) — acá, a
// diferencia de Tareas (una sola fila plan_kine por cliente), hay varias
// semanas, así que hace falta indicar cuál con ?semana=<id>.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const semanaId = new URL(req.url).searchParams.get("semana");
  if (!semanaId) return new Response("Falta indicar la semana.", { status: 400 });

  const supabase = await createClient();
  const [{ data: cliente }, { data: semana }] = await Promise.all([
    supabase.from("clients").select("nombre").eq("id", id).single<{ nombre: string }>(),
    supabase
      .from("plan_semanas")
      .select("dias, dias_publicado, mesociclo, objetivo")
      .eq("id", semanaId)
      .eq("client_id", id)
      .single<{ dias: DiaPlan[]; dias_publicado: DiaPlan[] | null; mesociclo: string; objetivo: string }>(),
  ]);

  if (!cliente || !semana) {
    return new Response("No se encontró esa semana para este cliente.", { status: 404 });
  }

  // La versión que el cliente YA vio (dias_publicado) si existe — mismo
  // criterio que el PDF de Tareas.
  const dias = semana.dias_publicado ?? semana.dias;

  const links = Array.from(
    new Set(dias.flatMap((d) => d.bloques.flatMap((b) => b.exercises)).map((e) => e.link.trim()).filter(Boolean))
  );
  const qrPorLink = new Map(
    await Promise.all(links.map(async (link) => [link, await QRCode.toDataURL(link, { margin: 0, width: 120 })] as const))
  );

  const buffer = await renderToBuffer(
    <RutinaPdfDocument
      clienteNombre={cliente.nombre}
      dias={dias}
      indicacionesTexto={[semana.mesociclo, semana.objetivo].filter((v) => v?.trim()).join(" · ")}
      qrPorLink={qrPorLink}
    />
  );

  const nombreArchivo = cliente.nombre.trim().replace(/\s+/g, "_");
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="plan-${nombreArchivo}.pdf"`,
    },
  });
}
