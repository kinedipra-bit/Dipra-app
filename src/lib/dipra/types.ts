// Tipos que reflejan el esquema de supabase/migrations/0001_init.sql.
// Mantener sincronizados si el esquema cambia.

export interface Cliente {
  id: string;
  nombre: string;
  iniciales: string;
  // Para emitir boletas — nullable, los clientes cargados antes de este
  // campo no lo tienen todavía.
  rut: string | null;
  telefono: string;
  correo: string;
  categoria: string;
  ocupacion: string;
  objetivo: string;
  // Cliente 100% remoto — solo planificación, Nicolás no lo atiende
  // presencialmente. Es una marca manual, informativa (no la misma idea
  // que esClienteRemoto en alertasProgramacion.ts, que infiere uso del
  // portal a partir de sesiones registradas).
  remoto: boolean;
  // false = este cliente no usa el portal (entrena personalizado presencial,
  // Nicolás nunca le comparte el plan) — apaga los avisos de "sin
  // compartir"/"el cliente ve otra semana" en Plan y Tareas. Default true.
  portal_habilitado: boolean;
  // Cliente dado de alta — ya entrena independiente, Nicolás no le va a
  // programar más semanas. Apaga el aviso de "semana completa — falta
  // programar la siguiente" (ver alertasProgramacion.ts), que si no se
  // queda sonando para siempre si el cliente sigue completando sus días
  // por su cuenta. No afecta el portal ni sus sesiones — puede seguir
  // registrándolas igual.
  de_alta: boolean;
  // Nivel de pliometría (NSCA) — para comparar los contactos programados
  // por sesión contra el rango sugerido de su nivel (ver PLIOMETRIA_NSCA
  // en tablaIntensidad.ts). Null = todavía sin definir.
  nivel_pliometria: NivelPliometria | null;
  // Objetivo/motivo de consulta/anamnesis — texto libre de Evaluación,
  // distinto de `objetivo` (más corto, orientado a la meta de entrenamiento).
  motivo_consulta: string;
  // Diagnóstico kinésico — opcional, solo aplica cuando el caso es una
  // rehabilitación (no todo cliente tiene uno).
  diagnostico_kinesico: string;
  // Para calcular edad automática y avisar cumpleaños próximos — nullable
  // porque los clientes cargados antes de este campo no la tienen.
  fecha_nacimiento: string | null;
  inicio: string; // date
  pilares: {
    movimiento: string;
    sueno: string;
    nutricion: string;
    mindset: string;
    regeneracion: string;
  };
  antecedentes: Record<string, string>;
  campos_extra: { id: string; etiqueta: string; valor: string }[];
  dolor_alicia: Record<string, string>;
  fms: import("./calc").FmsData;
  portal_token: string;
  semana_activa_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FmsHistorialEntry {
  id: string;
  client_id: string;
  fecha: string;
  fms: import("./calc").FmsData;
  created_at: string;
}

// Motivo de consulta + ALICIA de un episodio puntual — un cliente que vuelve
// por una consulta distinta agrega uno nuevo en vez de pisar el anterior.
export interface EpisodioHistorialEntry {
  id: string;
  client_id: string;
  fecha: string;
  motivo_consulta: string;
  dolor_alicia: Record<string, string>;
  created_at: string;
}

export interface ComposicionCorporalEntry {
  id: string;
  client_id: string;
  fecha: string;
  talla: number | null;
  peso: number | null;
  grasa_pct: number | null;
  masa_muscular: number | null;
  agua_pct: number | null;
  masa_osea: number | null;
}

export interface PrHistorialEntry {
  id: string;
  client_id: string;
  fecha: string;
  mesociclo: string;
  objetivo: string;
  sentadilla: number;
  peso_muerto: number;
  press_banca: number;
  press_militar: number;
  broad_jump: number;
  abalakov_jump: number;
  cmj: number;
  squat_jump: number;
  agarre_der: number;
  agarre_izq: number;
  dead_hang: number;
  pull_ups: number;
  push_up: number;
  plancha_frontal: number;
  plancha_lateral_der: number;
  plancha_lateral_izq: number;
  pararse_del_suelo: number;
  rdl: number;
  peso_muerto_variante: "Barra" | "Hexagonal" | null;
  sprint_segundos: number;
  cooper_metros: number;
  // Valores de métricas personalizadas (ver MetricaExtra) — clave = su id.
  extra: Record<string, number>;
  // Comentario puntual por prueba de esta visita (ej. "le dolió la
  // espalda" en dead_hang) — clave = MetricKey o id de MetricaExtra, mismo
  // espacio de claves que `extra`. Solo lleva las pruebas que SÍ tienen
  // comentario, no todas.
  notas: Record<string, string>;
}

// Movilidad articular (0-3, lógica FMS) — historial por fecha. Distinto de
// MovilidadEsferaEntry (patrón de movimiento libre por esfera corporal).
export interface MovilidadArticularEntry {
  id: string;
  client_id: string;
  fecha: string;
  hombro_der: number | null;
  hombro_izq: number | null;
  cadera_der: number | null;
  cadera_izq: number | null;
  tobillo_der: number | null;
  tobillo_izq: number | null;
  columna_extension: number | null;
  columna_flexion: number | null;
  columna_rotacion_der: number | null;
  columna_rotacion_izq: number | null;
  notas: string;
  created_at: string;
}

// Batería adulto mayor — 5 tests validados, un registro por fecha.
export interface BateriaAdultoMayorEntry {
  id: string;
  client_id: string;
  fecha: string;
  tug_segundos: number | null;
  sit_to_stand_reps: number | null;
  balance_unipodal_der_segundos: number | null;
  balance_unipodal_izq_segundos: number | null;
  step_up_reps: number | null;
  velocidad_marcha_mseg: number | null;
  notas: string;
  created_at: string;
}

// Ejercicio de rendimiento agregado por el profesional además de los fijos
// (ej. "RDL") — cliente_id null = disponible para todos los clientes,
// mismo criterio que PlantillaRutina.
export interface MetricaExtra {
  id: string;
  cliente_id: string | null;
  label: string;
  created_at: string;
}

export type EsferaKey = "craneo" | "torax" | "pelvis" | "tobillo";

export interface MovilidadEsferaEntry {
  id: string;
  client_id: string;
  patron: string;
  craneo: string;
  torax: string;
  pelvis: string;
  tobillo: string;
  // Qué cadena domina cada esfera para este patrón (ver ESFERA_TAGS en
  // constants.ts) — ej. tobillo: ["Apertura"] (pie plano). El texto libre
  // de arriba (craneo/torax/pelvis/tobillo) sigue siendo el comentario.
  tags: Partial<Record<EsferaKey, string[]>>;
  // Mini pizarra de diagnóstico de cadenas, dibujada a mano — path en el
  // bucket "diagramas" (ver subirDibujoCadenas en evaluacion/actions.ts).
  dibujo_path: string | null;
}

// Pruebas especiales — reemplaza a Movilidad articular (que queda en su
// tabla, sin romperse, pero deja de mostrarse). Historial por fecha, igual
// patrón que FMS.
export interface PruebaEspecialEntry {
  id: string;
  client_id: string;
  fecha: string;
  // Dorsiflexión de tobillo (knee-to-wall) — cm de referencia + semáforo
  // elegido a mano (no se calcula solo): rojo = no llega al maléolo
  // posterior, amarillo = hasta 10cm, verde = 10cm o más.
  tobillo_der_cm: number | null;
  tobillo_der_color: "rojo" | "amarillo" | "verde" | null;
  tobillo_izq_cm: number | null;
  tobillo_izq_color: "rojo" | "amarillo" | "verde" | null;
  // Hombro — positivo/negativo por lado.
  hombro_arco_doloroso_der: boolean;
  hombro_arco_doloroso_izq: boolean;
  neer_der: boolean;
  neer_izq: boolean;
  jobe_der: boolean;
  jobe_izq: boolean;
  hawkins_der: boolean;
  hawkins_izq: boolean;
  hombro_comentario: string;
  // ASLR de pie / en punta de pies — positivo/negativo + comentario libre
  // (no es un test estándar con una sola medida).
  aslr_pie_der: boolean;
  aslr_pie_izq: boolean;
  aslr_pie_comentario: string;
  // Rotación torácica respecto de lumbar (lumbar locked rotation test) —
  // grados de movilidad + positivo/negativo de DOLOR aparte (para
  // descartar componente lumbar, distinto del grado en sí).
  rotacion_toracica_der_grados: number | null;
  rotacion_toracica_izq_grados: number | null;
  rotacion_toracica_dolor_der: boolean;
  rotacion_toracica_dolor_izq: boolean;
  rotacion_toracica_comentario: string;
  notas: string;
  created_at: string;
}

export interface EvaluacionCustomEntry {
  id: string;
  client_id: string;
  fecha: string;
  nombre: string;
  resultado: string;
}

export interface EjercicioPlan {
  id: string;
  nombre: string;
  // Video alternativo a sugerir si el principal le molesta/duele al cliente
  // (ej. "si te duele la rodilla, probá este"). Se ve en su portal junto al
  // ejercicio, no reemplaza `link` — las dos conviven.
  linkAlternativo?: string;
  series: number;
  reps: number;
  kg: number;
  // Peso por serie individual (ej. 4 series con pesos distintos). Si tiene
  // al menos un valor cargado, tiene prioridad sobre `kg` para mostrar y
  // calcular volumen; `kg` queda como valor uniforme de respaldo/legacy.
  pesosSeries?: (number | string)[];
  // Reps por serie individual (ej. pirámide/ola 5-3-3-1). Igual que
  // pesosSeries: si tiene algún valor cargado, tiene prioridad sobre `reps`
  // para mostrar y calcular volumen; se puede combinar con pesosSeries
  // (cada índice es la misma serie) o usarse solo (kg uniforme).
  repsSeries?: (number | string)[];
  // Aclaración de las reps cuando el número solo no alcanza para explicar el
  // movimiento — ej. "5 a skip a la derecha y 5 a la izquierda". Se muestra
  // junto al número de reps, no lo reemplaza (el número sigue valiendo para
  // el volumen).
  notaReps?: string;
  // Trabajo por tiempo en vez de (o además de) reps — ej. "30 seg" para un
  // isométrico. Es la DURACIÓN del ejercicio, no confundir con `tut` (el
  // tempo de cada repetición, ver más abajo). Texto libre.
  tiempoSerie?: string;
  // Duración por serie individual (ej. "50 seg" la primera, "40 seg" la
  // segunda) — mismo criterio que pesosSeries/repsSeries: si tiene algún
  // valor cargado, tiene prioridad sobre tiempoSerie para mostrar; el campo
  // de arriba queda como valor uniforme de respaldo. Solo tiene sentido con
  // cargaTipo "tiempo".
  tiempoSeries?: string[];
  // Qué tipo de carga usa el ejercicio — determina qué campo se pide en vez
  // del Kg (banda/peso corporal no piden nada más, tiempo pide
  // `tiempoSerie`, vueltas pide `vueltas`). Sin setear = "kg" (default,
  // compatible con ejercicios cargados antes de este campo).
  cargaTipo?: "kg" | "banda" | "peso_corporal" | "tiempo" | "vueltas";
  // Solo si cargaTipo = "vueltas" (ej. rondas de un circuito).
  vueltas?: number;
  // Anotación de carga no numérica — ej. "Banda", "Peso corporal", "Lastre 5kg".
  tipoCarga?: string;
  // Marca reps/series "por lado" (ej. "5 reps por brazo") en vez de bilateral.
  unilateral?: boolean;
  // Distinto de `unilateral`: acá el peso cargado (kg o cada pesosSeries) es
  // el de CADA implemento (ej. dos mancuernas de 7,5 kg cada una), así que
  // el volumen real por repetición es el doble del número cargado.
  pesoCadaUno?: boolean;
  // Override opcional del grupo muscular/cualidad del BLOQUE — para bloques
  // "recíprocos" que alternan ejercicios de distinto grupo (ej. goblet
  // squat de tren inferior + pull over de tracción superior en el mismo
  // bloque). Si no se setea, hereda el del bloque (ver tablaIntensidad.ts).
  grupoMuscular?: GrupoMuscular;
  cualidad?: CualidadFuerza;
  // Clasificación del tipo de salto (ver TIPOS_INICIACION_SALTO y afines en
  // tablaIntensidad.ts) — solo tiene sentido cuando la cualidad efectiva es
  // "Pliometría", pero se guarda igual de suelto por si se reclasifica el
  // ejercicio después.
  saltoIniciacion?: string;
  saltoMovimiento?: string;
  saltoDireccion?: string;
  saltoEnfasis?: string;
  link: string;
  rpe: string;
  rir: string;
  // Tempo de CADA repetición (bajada-pausa-subida), ej. "3-1-1" en un
  // goblet squat = 3s excéntrico, 1s pausa abajo, 1s concéntrico. Solo
  // aplica a ejercicios CON carga — distinto de `tiempoSerie`, que es la
  // duración total de un ejercicio isométrico sin reps.
  tut: string;
  descanso: string;
  comentarioCliente: string;
}

// Por patrón de movimiento (empuje/tracción) en vez de solo tren superior/
// inferior — dos bloques de "tren inferior" pueden estresar grupos muy
// distintos (ej. búlgaras = dominante rodilla/empuje vs. peso muerto rumano
// = dominante cadera/tracción), así que agruparlos igual generaba avisos de
// descanso poco precisos.
export type GrupoMuscular =
  | "Empuje superior"
  | "Tracción superior"
  | "Empuje inferior"
  | "Tracción inferior"
  | "Full body"
  | "Core";

// Categorías NSCA + adaptación práctica (actualizado — reemplaza el set
// anterior de 6 cualidades, que mezclaba "fuerza general" con "hipertrofia
// funcional" en una sola categoría y no distinguía hipertrofia funcional
// (multiarticular) de no funcional (monoarticular)). Ver TABLA_INTENSIDAD
// en tablaIntensidad.ts para los números de cada una.
export type CualidadFuerza =
  | "Fuerza Máxima"
  | "Fuerza General / Base"
  | "Hipertrofia Funcional"
  | "Hipertrofia No Funcional"
  | "Resistencia a la Fuerza"
  | "Potencia (Esfuerzo Único)"
  | "Resistencia a la Potencia"
  | "Pliometría"
  | "Fuerza Rotacional";

// NSCA: Principiante 80-100 contactos/sesión, Intermedio 100-120, Avanzado
// 120-140 — ver PLIOMETRIA_NSCA en tablaIntensidad.ts.
export type NivelPliometria = "Principiante" | "Intermedio" | "Avanzado";

export interface BloquePlan {
  id: string;
  title: string;
  // Etiquetas opcionales para la sugerencia de programación semanal (sets
  // por cualidad vs. tabla de intensidad, y recordatorio de descanso por
  // grupo muscular) — ver src/lib/dipra/tablaIntensidad.ts.
  grupoMuscular?: GrupoMuscular;
  cualidad?: CualidadFuerza;
  exercises: EjercicioPlan[];
}

export interface DiaPlan {
  id: string;
  label: string;
  foco: string;
  bloques: BloquePlan[];
}

export interface PlanSemana {
  id: string;
  client_id: string;
  numero: number;
  mesociclo: string;
  // Agrupa varios mesociclos bajo un nombre común (ej. "Pretemporada"),
  // texto libre igual que mesociclo — "" si no se usa.
  macrociclo: string;
  objetivo: string;
  // Duración sugerida del mesociclo en semanas (típico 5-8) — con esto se
  // calcula "semana X de Y" y el aviso de fin de ciclo en Plan.
  duracion_semanas: number;
  // Texto libre para explicarle al cliente qué cambió esta semana y por
  // qué — se ve en su portal en vivo (igual que mesociclo/objetivo, no
  // depende de "Compartir rutina").
  comentario: string;
  dias: DiaPlan[];
  // "Compartir rutina": `dias` es el borrador que edita el profesional;
  // `dias_publicado` es lo último que el profesional compartió, y es lo
  // que realmente ve el cliente en su portal (nunca `dias` directo).
  dias_publicado: DiaPlan[] | null;
  publicado_at: string | null;
  cambios_sin_compartir: boolean;
  created_at: string;
  updated_at: string;
}

// Biblioteca de rutinas — plantilla reutilizable de una semana de plan de
// fuerza. `cliente_id` null = general (cualquier cliente); con valor = solo
// para seguir la línea de ese cliente puntual.
export interface PlantillaRutina {
  id: string;
  cliente_id: string | null;
  titulo: string;
  mesociclo: string;
  objetivo: string;
  dias: DiaPlan[];
  created_at: string;
}

// Plan de kinesiología/rehabilitación — independiente del de fuerza y sin
// el concepto de semanas (un solo set de días en curso por cliente). Mismo
// mecanismo de "compartir" que PlanSemana.
export interface PlanKine {
  id: string;
  client_id: string;
  dias: DiaPlan[];
  dias_publicado: DiaPlan[] | null;
  publicado_at: string | null;
  cambios_sin_compartir: boolean;
  // Indicaciones para el cliente (ej. "si te duele al saltar, suspendé esa
  // actividad") — independiente del mecanismo de compartir de `dias`, se ve
  // de inmediato en el portal.
  indicaciones_texto: string;
  created_at: string;
  updated_at: string;
}

// PDFs de indicaciones del cliente (ej. informe médico, indicaciones
// post-operatorias) — uno o varios, independiente de PlanKine.
export interface IndicacionPdfEntry {
  id: string;
  client_id: string;
  path: string;
  nombre: string;
  created_at: string;
}

export interface EjercicioSesion {
  id: string;
  // Id del EjercicioPlan de origen (ver agruparEjercicios.ejerciciosDesdeDia)
  // — permite, al guardar la sesión, actualizar ESE mismo ejercicio en la
  // semana activa del plan con lo realmente hecho (ver
  // sesiones/actions.crearSesion). Ejercicios agregados en vivo durante la
  // sesión (ver `extra`) no tienen equivalente en el plan, así que no lo
  // traen.
  planExercicioId?: string;
  nombre: string;
  seriesPlan: number;
  repsPlan: number;
  kgPlan: number;
  // Snapshot del peso por serie planificado (ver EjercicioPlan.pesosSeries).
  // Si el ejercicio del plan tenía carga distinta por serie, esto lleva esos
  // valores tal cual estaban al momento de elegir el día — es de referencia,
  // no se edita.
  pesosSeriesPlan?: (number | string)[];
  seriesReal: number;
  repsReal: number;
  kgReal: number;
  // Peso real por serie, editable — arranca con los mismos valores que
  // pesosSeriesPlan y el atleta/profesional ajusta según lo que hizo.
  pesosSeriesReal?: (number | string)[];
  // Reps reales por serie — para cuando el peso quedó fijo pero en una
  // vuelta puntual salieron menos repeticiones que las pedidas (fatiga,
  // técnica, etc.), en vez de un solo repsReal parejo para todas las series.
  repsSeriesReal?: (number | string)[];
  // Copiados del ejercicio del plan para que la sesión muestre exactamente
  // lo mismo que ve el profesional/atleta en la rutina (unilateral, peso
  // c/u, tipo de carga, duración si es por tiempo).
  unilateral?: boolean;
  pesoCadaUno?: boolean;
  tipoCarga?: string;
  tiempoSerie?: string;
  // Tempo de cada repetición (ej. "3/1/1") — copiado de EjercicioPlan.tut.
  // Antes no se copiaba a la sesión, así que ni el profesional ni el
  // cliente lo veían al registrar lo que hizo (solo quedaba en "Mi
  // rutina"). No confundir con tiempoSerie (duración del ejercicio).
  tut?: string;
  // Igual que en EjercicioPlan — necesario para que el volumen (ver
  // volumenEjercicioSesion) sepa que kgReal no es peso real cuando la carga
  // es banda/peso corporal/tiempo/vueltas.
  cargaTipo?: "kg" | "banda" | "peso_corporal" | "tiempo" | "vueltas";
  vueltas?: number;
  // Link del video del ejercicio en el plan — copiado al armar la sesión
  // del día para poder previsualizarlo igual que en "Mi rutina" (antes no
  // se copiaba y la sesión de hoy nunca mostraba el video).
  link?: string;
  // Título del bloque de origen (ver BloquePlan.title) al momento de elegir
  // el día — permite mostrar la sesión agrupada por bloque igual que en la
  // rutina, en vez de una lista plana de ejercicios. Sesiones guardadas
  // antes de este campo simplemente no lo traen.
  bloqueTitle?: string;
  // Copiado de EjercicioPlan.notaReps (ver ese campo) — aclaración de las
  // reps que el profesional dejó en el plan (ej. "5 a skip derecha y 5
  // izquierda", o un aviso puntual tipo "hoy te puse 5kg por una para ver
  // cómo responde la rodilla"). Antes no se copiaba a la sesión, así que el
  // cliente nunca la veía al registrar lo que hizo.
  notaReps?: string;
  // RPE general del ejercicio en la sesión — se mantiene por compatibilidad
  // con sesiones guardadas antes de poder marcarlo por serie (ver
  // rpeSeries). Si rpeSeries tiene valores, esos son los que se muestran.
  rpe: string;
  rpeSeries?: (number | string)[];
  // Comentario del atleta sobre ESTE ejercicio en ESTA sesión puntual —
  // distinto de EjercicioPlan.comentarioCliente, que es un único campo
  // persistente en la rutina (no queda registro de en qué sesión se
  // escribió). Opcional porque las sesiones cargadas por el profesional no
  // lo usan.
  comentario?: string;
  // true si se agregó durante la sesión (no venía del día del plan
  // elegido) — ej. el profesional, presente con el cliente, decide sumar
  // un ejercicio que no estaba planificado. Sin equivalente en el plan:
  // seriesPlan/repsPlan/kgPlan quedan en 0 y `nombre` se edita a mano en
  // vez de venir fijo del plan.
  extra?: boolean;
}

export interface Sesion {
  id: string;
  client_id: string;
  fecha: string;
  tipo: string;
  dia_plan_label: string;
  // Semana de Plan (fuerza) que estaba activa al registrar la sesión — para
  // que "semana completa" (ver alertasProgramacion.ts) sepa con certeza a
  // qué semana pertenece, en vez de adivinar por fecha+nombre de día (dos
  // semanas distintas pueden tener días con el mismo nombre). Null en
  // sesiones de antes de este campo, o si el cliente no tenía semana activa.
  semana_id: string | null;
  es_primera_sesion: boolean;
  comentarios_pre: string;
  pilares: { sueno: string; nutricion: string; hidratacion: string; movimiento: string; estres: string };
  comentarios: string;
  ejercicios: EjercicioSesion[];
  // La registró el cliente desde su portal (vs. el profesional en una
  // atención presencial) — determina si el profesional "todavía no la vio".
  registrada_por_cliente: boolean;
  // Solo relevante cuando registrada_por_cliente=true: el profesional ya la
  // revisó. Las que carga el profesional mismo arrancan revisadas.
  revisada: boolean;
  // Nota interna del profesional sobre ESTA sesión puntual — privada, el
  // cliente nunca la ve (a diferencia de `comentarios`, que es lo que
  // escribe el cliente y sí es suyo para que lo vea). Distinto de
  // "revisada", que solo marca que ya se vio.
  comentario_profesional: string;
  created_at: string;
}

export interface Cita {
  id: string;
  client_id: string | null;
  cliente_nombre: string;
  fecha: string;
  hora: string;
  tipo: string;
  estado: "pendiente" | "confirmada" | "alerta" | "cancelada" | "no_asistio";
  // A qué día del plan corresponde esta cita (ej. "Día 2"), si se asignó —
  // permite calcular descansos reales entre sesiones (ver tablaIntensidad.ts).
  dia_plan_label?: string | null;
  // Si es parte de un entrenamiento grupal, el grupo al que pertenece — las
  // citas de la misma clase (misma fecha/hora) comparten este id, cada una
  // sigue siendo una fila por persona (mismo estado/asistencia de siempre).
  grupo_id?: string | null;
}

// Horario semanal recurrente de un cliente — plantilla que "Generar citas"
// usa para crear las citas reales (ver supabase/migrations/0025).
export interface HorarioCliente {
  id: string;
  client_id: string;
  // 0=lunes .. 4=viernes.
  dia_semana: number;
  hora: string;
  tipo: string;
  activo: boolean;
  created_at: string;
}

export interface Feriado {
  fecha: string;
  nombre: string;
}

// Entrenamiento grupal — roster fijo (hasta 8 personas) con su propia
// planificación, como un "cliente virtual" para el módulo de Plan. Cada
// miembro conserva su ficha individual intacta: las evaluaciones grupales
// escriben en client_pr_historial/client_composicion_corporal/clients.fms
// de cada persona, nunca en una tabla aparte.
export interface Grupo {
  id: string;
  nombre: string;
  semana_activa_id: string | null;
  created_at: string;
}

export interface GrupoPlanSemana {
  id: string;
  grupo_id: string;
  numero: number;
  mesociclo: string;
  objetivo: string;
  dias: DiaPlan[];
  created_at: string;
  updated_at: string;
}

export interface EjercicioBiblioteca {
  id: string;
  nombre: string;
  link: string;
}

// Finanzas — módulo administrativo (catálogo de servicios, qué plan tiene
// cada cliente, pagos recibidos y gastos de la clínica).
export interface Servicio {
  id: string;
  nombre: string;
  tipo: "sesion" | "plan";
  precio: number;
  periodicidad: string;
  descripcion: string;
  activo: boolean;
  created_at: string;
}

export interface ClienteServicio {
  id: string;
  client_id: string;
  servicio_id: string;
  precio_acordado: number;
  fecha_inicio: string;
  fecha_fin: string | null;
  activo: boolean;
  created_at: string;
}

export interface Pago {
  id: string;
  client_id: string;
  cliente_servicio_id: string | null;
  monto: number;
  fecha: string;
  metodo: string;
  periodo: string;
  comentario: string;
  created_at: string;
}

export interface Gasto {
  id: string;
  fecha: string;
  categoria: string;
  monto: number;
  descripcion: string;
  created_at: string;
}

// Mini calendario del portal: fechas sueltas que el propio cliente confirma
// como "voy a entrenar este día" — de ahí sale el recordatorio push.
export interface DiaEntrenamiento {
  id: string;
  client_id: string;
  fecha: string;
  created_at: string;
}

// Marca de "lo hice" de un día de Tareas (kinesiología) — ver migración
// 0024, separada de `sesiones` (que es de la rutina de fuerza).
export interface TareaCheckin {
  id: string;
  client_id: string;
  dia_id: string;
  dia_label: string;
  fecha: string;
  created_at: string;
}

// Pulso diario de dolor/energía — un registro por cliente por día,
// independiente de qué tarea se marcó hecha (ver TareaCheckin).
export interface CheckinDiario {
  id: string;
  client_id: string;
  fecha: string;
  dolor: number;
  energia: number;
  nota: string;
  created_at: string;
}

// Suscripción de notificaciones push (Web Push) de un dispositivo del
// portal de un cliente — ver src/lib/push.ts.
export interface PushSubscriptionRow {
  id: string;
  client_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: string;
}
