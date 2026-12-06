// Constantes de negocio migradas 1:1 desde dipra-app.jsx (líneas ~107-232).
// No reinterpretar los valores/textos — son parte de la lógica clínica
// validada del prototipo.

export const PILARES_KEYS = [
  { key: "sueno", label: "Sueño" },
  { key: "nutricion", label: "Nutrición" },
  { key: "hidratacion", label: "Hidratación" },
  { key: "movimiento", label: "Movimiento" },
  { key: "estres", label: "Estrés mental general", invertido: true },
] as const;

export const TIPOS_SESION = [
  "Kinesiología",
  "Entrenamiento personalizado",
  "Rendimiento",
  "Evaluación",
] as const;

// Categorías reales de la planilla "Nueva Agenda" de Nicolás/Estefanía (con
// sus mismos colores) — reemplaza el set anterior, que era una
// aproximación sin ver la planilla real.
export const TIPOS_CITA = [
  "Grupo Fuerza",
  "Personalizado",
  "Masajes",
  "Kine",
  "Evaluación",
  "Online",
] as const;

// Un color por tipo de cita, igual a la leyenda de la planilla — lo usan la
// grilla mensual de Agenda, CitaRow y la grilla de Horarios.
export const TIPO_CITA_COLOR: Record<(typeof TIPOS_CITA)[number], string> = {
  "Grupo Fuerza": "dp-bg-blue-soft",
  Personalizado: "dp-bg-yellow-soft",
  Masajes: "dp-bg-pink-soft",
  Kine: "dp-bg-purple-soft",
  Evaluación: "dp-bg-amber-soft",
  Online: "dp-bg-lime-soft",
};

export const ESTADOS_CITA = ["pendiente", "confirmada", "alerta", "cancelada", "no_asistio"] as const;

// 0=lunes .. 4=viernes — la agenda y los horarios solo operan de lunes a
// viernes.
export const DIAS_SEMANA_CORTO = ["Lun", "Mar", "Mié", "Jue", "Vie"] as const;
export const DIAS_SEMANA_LARGO = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"] as const;

export const DAY_LABELS = ["Día 1", "Día 2", "Día 3", "Día 4"] as const;

// "Antecedentes mórbidos" pasó a ser el TÍTULO de un grupo de campos (no una
// casilla propia para llenar) — Nicolás lo pidió así porque en la ficha
// real se piensa por sistema (sistémicos, respiratorios, neurológicos...),
// no como un cajón único de texto libre. `grupo` dice bajo qué
// encabezado va cada campo en FichaForm; "morbidos" (la key vieja) se
// mantiene como catch-all "Otros / sin clasificar" dentro del mismo grupo
// para no perder texto que algún cliente ya tenga cargado ahí.
export const ANTECEDENTES_CAMPOS = [
  { key: "sistemicos", label: "Sistémicos", grupo: "morbidos" },
  { key: "respiratorios", label: "Respiratorios", grupo: "morbidos" },
  { key: "neurologicos", label: "Neurológicos", grupo: "morbidos" },
  { key: "cardiacos", label: "Cardíacos", grupo: "morbidos" },
  { key: "cancer", label: "Cáncer", grupo: "morbidos" },
  { key: "cronicas", label: "Enfermedades crónicas", grupo: "morbidos" },
  { key: "hormonal", label: "Hormonales", grupo: "morbidos" },
  { key: "morbidos", label: "Otros / sin clasificar", grupo: "morbidos" },
  { key: "qx", label: "Antecedentes quirúrgicos", grupo: "otros" },
  { key: "partos", label: "Partos", grupo: "otros" },
  { key: "deporte", label: "Deporte practicado", grupo: "otros" },
  { key: "lesiones", label: "Lesiones previas", grupo: "otros" },
] as const;

export const PILARES_DESCRIPTIVOS_CAMPOS = [
  { key: "movimiento", label: "Movimiento" },
  { key: "sueno", label: "Sueño" },
  { key: "nutricion", label: "Nutrición" },
  { key: "mindset", label: "Estrés mental general" },
  { key: "regeneracion", label: "Regeneración" },
] as const;

export const ALICIA_CAMPOS = [
  { key: "antiguedad", label: "Antigüedad" },
  { key: "localizacion", label: "Localización" },
  { key: "irradiacion", label: "Irradiación" },
  { key: "caracter", label: "Carácter" },
  { key: "intensidad", label: "Intensidad" },
  { key: "atenuacionAgravacion", label: "Atenuación / agravación" },
] as const;

export const ESFERAS = ["Cráneo", "Tórax", "Pelvis", "Tobillo"] as const;

// Qué cadena domina cada esfera en un patrón evaluado (ver
// MovilidadEsferaEntry.tags) — ej. "tobillo: Apertura (pie plano)".
export const ESFERA_TAGS = ["Flexión", "Extensión", "Apertura", "Cierre"] as const;

// Texto de ayuda del semáforo de dorsiflexión de tobillo (knee-to-wall) en
// Pruebas especiales — el color lo elige el profesional a mano, esto solo
// recuerda el criterio.
export const TOBILLO_SEMAFORO_AYUDA =
  "Un pie adelante del otro, evaluá la flexión de tobillo de la pierna de atrás (knee-to-wall): " +
  "🔴 rojo = la rodilla no llega a pasar la parte posterior del maléolo. " +
  "🟡 amarillo = pasa el maléolo pero queda por debajo de 10cm. " +
  "🟢 verde = 10cm o más.";

// Enfoques estándar de mesociclo (fuerza) — valores por defecto, el
// profesional puede escribir cualquier otro con "Otro (especificar)".
// Duración sugerida típica 5-8 semanas (ver duracion_semanas en PlanSemana).
export const ENFOQUES_PLAN = [
  "Adaptación",
  "Transición",
  "Fuerza general + Hipertrofia",
  "Fuerza general + Fuerza máxima (pre-plio)",
  "Fuerza máxima + Plio + Hipertrofia",
  "Puesta a punto",
  "Tapering",
  "Regeneración",
] as const;

/* Base de sugerencias FMS — qué evaluar a continuación cuando un movimiento
   puntúa 1 o 2, para distinguir si la limitación es de rango/movilidad real
   o de control motor/estabilidad. Texto clínico validado, copiar tal cual. */
export const FMS_SUGERENCIAS: Record<
  string,
  { label: string; 0: string; 1: string; 2: string }
> = {
  sentadilla: {
    label: "Sentadilla",
    0: "Puntaje 0 = dolor presente. No sigas cargando el patrón — localiza el dolor (¿lumbar, rodilla, cadera?) con palpación y movimientos activos aislados antes de decidir si sigues con el screening.",
    1: "Reevaluar con talones elevados (heel-lift) y comparar con brazos cruzados al pecho vs. overhead — para diferenciar restricción de tobillo/cadera de un déficit de control de tronco.",
    2: "Comparar con knee-to-wall test de tobillo y una sentadilla asistida (sosteniéndose) para confirmar si la limitación es de rango de tobillo o de estabilidad.",
  },
  pasoValla: {
    label: "Paso valla",
    0: "Puntaje 0 = dolor presente durante el paso. Aísla si el dolor es de cadera de apoyo o de la pierna que se eleva con pruebas activas simples antes de continuar.",
    1: "Evaluar control de cadera en apoyo unipodal de la pierna de apoyo, y rango de flexión de cadera en decúbito de la pierna que se eleva — para diferenciar estabilidad de la pierna portante de movilidad de la pierna móvil.",
    2: "Revisar rotación de tronco y equilibrio dinámico durante el paso, comparando con el mismo movimiento de forma más lenta y controlada.",
  },
  estocada: {
    label: "Estocada",
    0: "Puntaje 0 = dolor presente. Revisa rodilla delantera y cadera trasera por separado (carga vs. rango) antes de seguir con el screening.",
    1: "Evaluar dorsiflexión de tobillo (knee-to-wall) y rotación de tronco en half-kneeling — para diferenciar restricción de tobillo de un déficit de control de tronco/cadera.",
    2: "Comparar la estocada estática vs. en movimiento, y revisar movilidad de flexores de cadera (Thomas test) del lado trasero.",
  },
  hombro: {
    label: "Movilidad de hombro",
    0: "Puntaje 0 = dolor presente (o clearing positivo). No sigas testeando rango activo de ese hombro — evalúa arco doloroso y rotadores antes de continuar.",
    1: "Comparar rango pasivo vs. activo de rotación de hombro, y evaluar movilidad torácica en sedente — para diferenciar restricción gleno-humeral real de una compensación torácica.",
    2: "Revisar movilidad escapular (scapular wall slides) y cápsula posterior de hombro.",
  },
  aslr: {
    label: "ASLR",
    0: "Puntaje 0 = dolor presente. Diferencia si el dolor aparece en la pierna que se eleva o en la de apoyo antes de decidir seguimiento.",
    1: "Evaluar control de flexión de cadera de pie (marcha con rodilla alta / standing active hip flexion) y comparar con un hip hinge a una pierna — para saber si es un problema real de rango (isquiotibial) o de control motor/estabilidad de pelvis.",
    2: "Comparar ASLR activo vs. pasivo (asistido) para descartar un componente de control más que de rango puro.",
  },
  pushUp: {
    label: "Push up",
    0: "Puntaje 0 = dolor presente (o clearing de extensión positivo). Evalúa lumbar en extensión antes de seguir cargando el patrón.",
    1: "Evaluar plancha frontal (tiempo de sostén) y repetir el push-up desde rodillas — para diferenciar déficit de fuerza de tronco de un patrón de reclutamiento ineficiente.",
    2: "Revisar activación de core en cuadrupedia (bird-dog) antes de re-testear.",
  },
  rotacion: {
    label: "Estabilidad rotacional",
    0: "Puntaje 0 = dolor presente (o clearing de flexión positivo). Evalúa lumbar en flexión y cuadrante afectado antes de continuar.",
    1: "Evaluar bird-dog unilateral y plancha lateral — para diferenciar control rotacional del core de una falta de estabilidad en cadera/hombro portante.",
    2: "Repetir con apoyo en rodillas para aislar si el déficit es de fuerza o de coordinación.",
  },
};

// Toe touch no puntúa junto a los otros 7 movimientos (no es 0-3), pero un
// resultado positivo (dedos no llegan al piso, queda a X cm) es indicador
// de restricción de cadena posterior — se muestra como sugerencia aparte.
export const TOE_TOUCH_SUGERENCIA =
  "Restricción de cadena posterior (isquiotibiales / gastrocnemios / fascia posterior). Sumar trabajo de movilidad de cadena posterior antes de re-testear (ej. stretching activo de isquiotibiales, movilidad de tobillo en carga).";

export function emptyFms() {
  return {
    sentadilla: "",
    pasoValla: { d: "", i: "" },
    estocada: { d: "", i: "" },
    clearingTobDolor: { d: false, i: false },
    clearingTobMob: { d: false, i: false },
    hombro: { d: "", i: "" },
    clearingHombro: { d: false, i: false },
    aslr: { d: "", i: "" },
    pushUp: "",
    clearingExtension: false,
    rotacion: { d: "", i: "" },
    clearingFlexion: false,
    toeTouch: "",
    clearingMuneca: { der: false, izq: false },
    seguimientoPropio: {} as Record<string, string>,
    comentario: "",
  };
}

export function emptySesionPilares() {
  return { sueno: "", nutricion: "", hidratacion: "", movimiento: "", estres: "" };
}

export function blockTemplate() {
  return [
    { id: crypto.randomUUID(), title: "Calentamiento", exercises: [] },
    { id: crypto.randomUUID(), title: "Bloque principal", exercises: [] },
    { id: crypto.randomUUID(), title: "Accesorios", exercises: [] },
  ];
}

export function nuevosDias() {
  return DAY_LABELS.map((label) => ({
    id: crypto.randomUUID(),
    label,
    foco: "",
    bloques: blockTemplate(),
  }));
}
