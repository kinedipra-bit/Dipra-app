import type { Cita, DiaPlan, Sesion } from "./types";

export interface AlertaProgramacion {
  tipo: "semana-completa" | "sin-revisar";
  detalle: string;
}

type SesionParaAlerta = Pick<Sesion, "dia_plan_label" | "registrada_por_cliente" | "revisada" | "semana_id">;

/**
 * Alertas de programación para UN cliente — pensadas solo para clientes que
 * efectivamente usan el portal remoto (ver `esClienteRemoto`), no para
 * atención presencial: ahí el profesional ya está con la persona y no
 * necesita que la app se lo recuerde.
 *
 *  - "sin-revisar": el cliente registró una sesión desde su portal que el
 *    profesional todavía no marcó como revisada.
 *  - "semana-completa": ya hay una sesión registrada para CADA día de la
 *    semana activa (comparando por `semana_id`, no por fecha — dos semanas
 *    distintas pueden tener días con el mismo nombre por defecto, así que
 *    antes una sesión cargada con fechas que se solapaban al cambio de
 *    semana podía contarse por error como si fuera de la semana nueva) y
 *    todavía es la semana activa — momento de armar la siguiente.
 */
export function alertasCliente({
  dias,
  semanaId,
  sesiones,
  deAlta = false,
}: {
  dias: DiaPlan[];
  semanaId: string | null | undefined;
  sesiones: SesionParaAlerta[];
  // Cliente dado de alta (ver Cliente.de_alta) — ya entrena independiente,
  // no hace falta seguir avisando que "falta programar la siguiente". El
  // aviso de sesiones sin revisar se mantiene igual: seguir viendo qué
  // registró, aunque ya no se le programe nada más, sigue teniendo sentido.
  deAlta?: boolean;
}): AlertaProgramacion[] {
  const alertas: AlertaProgramacion[] = [];

  const sinRevisar = sesiones.filter((s) => s.registrada_por_cliente && !s.revisada).length;
  if (sinRevisar > 0) {
    alertas.push({
      tipo: "sin-revisar",
      detalle: `${sinRevisar} sesión${sinRevisar > 1 ? "es" : ""} sin revisar`,
    });
  }

  if (!deAlta && dias.length > 0 && semanaId) {
    const diasCompletados = new Set(
      sesiones.filter((s) => s.semana_id === semanaId && s.dia_plan_label).map((s) => s.dia_plan_label)
    );
    if (dias.every((d) => diasCompletados.has(d.label))) {
      alertas.push({ tipo: "semana-completa", detalle: "Semana completa — falta programar la siguiente" });
    }
  }

  return alertas;
}

// Un cliente cuenta como "remoto" si alguna vez registró al menos una
// sesión desde su portal — es la evidencia real de que usa el servicio,
// a diferencia de solo tener un portal_token (todos los clientes lo
// tienen, lo usen o no).
export function esClienteRemoto(sesiones: Pick<Sesion, "registrada_por_cliente">[]): boolean {
  return sesiones.some((s) => s.registrada_por_cliente);
}

export interface CitaSinSeguimiento {
  citaId: string;
  clienteId: string;
  clienteNombre: string;
  fecha: string;
  tipo: string;
}

type CitaParaSeguimiento = Pick<Cita, "id" | "client_id" | "cliente_nombre" | "fecha" | "tipo" | "estado">;
type SesionParaSeguimiento = Pick<Sesion, "client_id" | "fecha">;

// Solo estos tipos de cita esperan una sesión cargada — "Evaluación" se
// registra por otro lado (pestaña de evaluación/evolución), no en
// `sesiones`, así que nunca tendría "seguimiento" aunque se haya hecho.
const TIPOS_CON_SEGUIMIENTO = ["Kine", "Personalizado", "Grupo Fuerza"];

/**
 * Citas ya pasadas (de kinesiología o entrenamiento) que nadie marcó como
 * "Cancelada"/"No asistió" y que tampoco tienen una sesión registrada para
 * ese cliente+fecha — probablemente se hizo la atención pero se olvidaron
 * de cargar la evolución. Ignora citas sin ficha (client_id null): no hay
 * con qué cruzarlas contra `sesiones`.
 */
export function citasSinSeguimiento(
  citas: CitaParaSeguimiento[],
  sesiones: SesionParaSeguimiento[]
): CitaSinSeguimiento[] {
  const sesionesClave = new Set(sesiones.map((s) => `${s.client_id}::${s.fecha}`));
  return citas
    .filter(
      (c) =>
        c.client_id &&
        TIPOS_CON_SEGUIMIENTO.includes(c.tipo) &&
        c.estado !== "cancelada" &&
        c.estado !== "no_asistio" &&
        !sesionesClave.has(`${c.client_id}::${c.fecha}`)
    )
    .map((c) => ({
      citaId: c.id,
      clienteId: c.client_id as string,
      clienteNombre: c.cliente_nombre,
      fecha: c.fecha,
      tipo: c.tipo,
    }));
}
