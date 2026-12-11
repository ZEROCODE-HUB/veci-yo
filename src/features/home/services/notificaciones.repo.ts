import { tr, tx } from "@/shared/idioma";
import type { Audiencia } from "@/shared/utils/audienciaPorRol";
import { supabase } from "@/shared/services/supabase";
import { ahora, desdeLaBase, formatDate, formatTime, haciaLaBase } from "@/shared/utils";
import type { Notificacion } from "../types";
import type { Database } from "@/shared/types/database.types";

type MotivoNotificacion = Database["public"]["Enums"]["motivo_notificacion"];

/**
 * Bandeja de notificaciones.
 *
 * Antes venían de un store con doce avisos fijos agrupados por rol: todos los
 * propietarios del edificio veían "tienes un paquete en portería" y el estado
 * `leida` se perdía al recargar. Ahora cada fila pertenece a una persona y las
 * escriben los disparadores de la base (migración 20260922090000).
 */

/** El emoji es presentación; lo decide el motivo, no lo guarda la base. */
const EMOJI: Record<MotivoNotificacion, string> = {
  correspondencia_recibida: "📦",
  correspondencia_entregada: "📬",
  // Una novedad con el paquete: llegó roto, mojado, abierto (15/10/2026).
  correspondencia_incidencia: "⚠️",
  // Para la portería: el anfitrión decidió sobre un menor que ella marcó.
  menor_revisado: "🧒",
  // Las PQRS (15/10/2026).
  reclamo_nuevo: "📝",
  reclamo_respondido: "✅",
  visita_ingreso: "🔑",
  reserva_aprobada: "🏖️",
  reserva_rechazada: "🚫",
  // Lo que otro hace con la reserva de tu vivienda (15/10/2026).
  reserva_creada: "📅",
  reserva_cambiada: "🔁",
  reserva_cancelada: "❌",
  anuncio_publicado: "📢",
  reconocimiento_recibido: "🏅",
  sos_activado: "🆘",
  sos_atendido: "🛟",
  llamada_perdida: "📵",
  reserva_por_aprobar: "🧾",
  mensaje_de_chat: "💬",
  // Los de la estancia, para el anfitrión (14/10/2026).
  huesped_salida_parcial: "🚶",
  huesped_salida: "🏁",
  verificacion_requiere_revision: "🛡️",
  menor_por_revisar: "👶",
  preregistro_incompleto: "⏰",
  // Una reserva del calendario cae sobre visitas de amigos (10/11/2026).
  visitas_en_la_estancia: "👥",
  // El que cada quien se manda desde Perfil › Avisos (22/10/2026).
  aviso_de_prueba: "🧪",
  // La prórroga del turno del guardia (30/10/2026).
  prorroga_solicitada: "⏱️",
  prorroga_respondida: "⏱️",
  // Se publicó una actualización de la app (OTA), 22/10/2026.
  app_actualizada: "⬆️",
  // El día elegido para recordar el pago de un servicio (25/10/2026).
  servicio_por_pagar: "💡",
  // Con inquilino líder, el propietario pasa a no residente (17/11/2026).
  residencia_cambiada: "🏠",
};

/** "Hoy" y "Ayer" leen mejor que la fecha en una bandeja. */
function etiquetaFecha(fecha: Date): string {
  const hoy = ahora();
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diferencia = (dia(hoy) - dia(fecha)) / 86_400_000;
  if (diferencia === 0) return "Hoy";
  if (diferencia === 1) return "Ayer";
  return formatDate(fecha);
}

/*
  `condominioId`: con un rol de edificio (administración o portería), solo los
  avisos de ese edificio (11/12/2026). Quien administra dos veía en uno los del
  otro, y «marcar todas» se los daba por leídos.
*/
export async function obtenerNotificaciones(condominioId?: string): Promise<Notificacion[]> {
  let consulta = supabase
    .from("notificacion")
    .select("id, tipo, titulo, mensaje, entidad_tipo, entidad_id, leida_en, created_at, audiencia");
  if (condominioId) consulta = consulta.eq("condominio_id", condominioId);
  const { data, error } = await consulta
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw error;

  // De qué vivienda o de qué trabajo es cada uno (10/11/2026): la bandeja es
  // de la persona y puede mezclar el 102 con la administración.
  const ids = (data ?? []).map((f) => f.id);
  const origen = new Map<string, { unidadId: string | null; deLaAdministracion: boolean; deLaPorteria: boolean }>();
  if (ids.length) {
    const donde = await supabase.rpc("de_donde_son_mis_avisos", { p_ids: ids });
    if (donde.error) throw donde.error;
    for (const d of donde.data ?? []) {
      origen.set(d.notificacion_id, {
        unidadId: d.unidad_id,
        deLaAdministracion: Boolean(d.de_la_administracion),
        deLaPorteria: Boolean(d.de_la_porteria),
      });
    }
  }

  return (data ?? []).map((fila) => {
    const creada = desdeLaBase(fila.created_at);
    return {
      ...origen.get(fila.id),
      id: fila.id,
      emoji: EMOJI[fila.tipo] ?? "🔔",
      titulo: tr(fila.titulo),
      mensaje: tr(fila.mensaje),
      hora: formatTime(creada),
      fecha: etiquetaFecha(creada),
      leida: fila.leida_en !== null,
      tipo: fila.tipo,
      entidadTipo: fila.entidad_tipo,
      entidadId: fila.entidad_id,
      audiencia: (fila.audiencia as Audiencia | null) ?? null,
    };
  });
}

/** Los avisos de la estancia que el anfitrión ve en su inicio (14/10/2026). */
const DE_LA_ESTANCIA: MotivoNotificacion[] = [
  "visita_ingreso",
  "huesped_salida_parcial",
  "huesped_salida",
  "verificacion_requiere_revision",
  "menor_por_revisar",
  "preregistro_incompleto",
  "visitas_en_la_estancia",
];

/**
 * Lo último que pasó con sus huéspedes: entradas, salidas parciales, la salida
 * del último, lo que pide su aprobación. Lo pidió la responsable de producto:
 * «se notifica al anfitrión, en la vista del home».
 */
export async function obtenerAvisosDeEstancia(cuantos = 5): Promise<Notificacion[]> {
  const { data, error } = await supabase
    .from("notificacion")
    .select("id, tipo, titulo, mensaje, entidad_tipo, entidad_id, leida_en, created_at")
    .in("tipo", DE_LA_ESTANCIA)
    .order("created_at", { ascending: false })
    .limit(cuantos);
  if (error) throw error;
  return (data ?? []).map((fila) => {
    const creada = desdeLaBase(fila.created_at);
    return {
      id: fila.id,
      emoji: EMOJI[fila.tipo] ?? "🔔",
      titulo: tr(fila.titulo),
      mensaje: tr(fila.mensaje),
      hora: formatTime(creada),
      fecha: etiquetaFecha(creada),
      leida: fila.leida_en !== null,
      tipo: fila.tipo,
      entidadTipo: fila.entidad_tipo,
      entidadId: fila.entidad_id,
    };
  });
}

/** A dónde apunta un aviso: para abrir su pantalla al tocar el push. */
export async function entidadDelAviso(id: string) {
  const { data, error } = await supabase
    .from("notificacion")
    .select("tipo, entidad_tipo, entidad_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data
    ? { tipo: data.tipo as string, entidadTipo: data.entidad_tipo, entidadId: data.entidad_id }
    : null;
}

export async function marcarNotificacionLeida(id: string) {
  const { error } = await supabase
    .from("notificacion")
    .update({ leida_en: haciaLaBase(ahora()) })
    .eq("id", id)
    .is("leida_en", null);

  if (error) throw error;
}

export async function marcarTodasLeidas(condominioId?: string) {
  let consulta = supabase
    .from("notificacion")
    .update({ leida_en: haciaLaBase(ahora()) })
    .is("leida_en", null);
  if (condominioId) consulta = consulta.eq("condominio_id", condominioId);
  const { error } = await consulta;

  if (error) throw error;
}

/** Cuántas quedan sin leer, para el punto de la campana. */
export async function contarSinLeer(condominioId?: string): Promise<number> {
  let consulta = supabase
    .from("notificacion")
    .select("id", { count: "exact", head: true })
    .is("leida_en", null);
  if (condominioId) consulta = consulta.eq("condominio_id", condominioId);
  const { count, error } = await consulta;

  if (error) throw error;
  return count ?? 0;
}

/**
 * Por dónde quiere cada quien que le avisen de cada cosa.
 *
 * Lo pidió el cliente el 02/10/2026: «WhatsApp configurable por residente y
 * por tipo de aviso». Y está en el alcance del proyecto desde el principio: el
 * KT nombra «integración WhatsApp» entre las de notificaciones, marcada como no
 * verificada en código. No lo estaba: no había nada.
 *
 * **Nada de esto manda todavía un WhatsApp ni un correo.** Hace falta una
 * cuenta de WhatsApp Business API y un SMTP propio, y ninguno de los dos
 * existe. Lo que sí hay es la elección, guardada y **leída por quien avisa**:
 * `notificar_unidad` y el aviso de un reconocimiento preguntan antes de
 * insertar en la campana. Sin eso, `por_app` sería la novena casilla
 * decorativa de este proyecto.
 */
export interface PreferenciaDeAviso {
  motivo: MotivoNotificacion;
  emoji: string;
  etiqueta: string;
  porApp: boolean;
  porCorreo: boolean;
  porWhatsapp: boolean;
  /** Push al celular (OneSignal), 22/10/2026. */
  porPush: boolean;
  /** Falso en la alarma de pánico: una alarma que se silencia no es una alarma. */
  configurable: boolean;
}

/** Cómo se llama cada motivo en la pantalla. El enum no es para leerlo. */
const ETIQUETA_MOTIVO: Record<MotivoNotificacion, string> = {
  correspondencia_recibida: tx("Llega un paquete"),
  correspondencia_entregada: tx("Me entregan un paquete"),
  correspondencia_incidencia: tx("Hay una novedad con un paquete mío"),
  menor_revisado: tx("El anfitrión decide sobre un menor que dejé en espera"),
  reclamo_nuevo: tx("Llega una PQRS que me toca atender o ver"),
  reclamo_respondido: tx("Responden una PQRS mía"),
  visita_ingreso: tx("Entra una visita mía"),
  reserva_aprobada: tx("Me aprueban una reserva"),
  reserva_rechazada: tx("Me rechazan una reserva"),
  reserva_creada: tx("Me hacen una reserva a nombre de mi vivienda"),
  reserva_cambiada: tx("Me cambian una reserva"),
  reserva_cancelada: tx("Me cancelan una reserva"),
  anuncio_publicado: tx("Se publica un anuncio"),
  reconocimiento_recibido: tx("Recibo un reconocimiento"),
  sos_activado: tx("Alarma de S.O.S."),
  sos_atendido: tx("Atienden el S.O.S. que pedí"),
  llamada_perdida: tx("Nadie contesta una llamada a portería que me tocaba"),
  reserva_por_aprobar: tx("Hay una reserva que tengo que aprobar"),
  /*
    «Me escriben» y no «mensaje de chat»: la lista de avisos se lee como una
    frase en primera persona --«Llega un paquete», «Entra una visita mía»-- y
    una que diga el nombre interno del motivo se nota.
  */
  mensaje_de_chat: tx("Me escriben por el chat"),
  // Los de la estancia, para el anfitrión (14/10/2026).
  huesped_salida_parcial: tx("Sale alguien de mi estancia y quedan otros"),
  huesped_salida: tx("Sale el último huésped de mi estancia"),
  verificacion_requiere_revision: tx("Un huésped necesita mi aprobación"),
  menor_por_revisar: tx("La portería duda de un menor de mi estancia"),
  preregistro_incompleto: tx("Un huésped llega pronto sin preregistro"),
  visitas_en_la_estancia: tx("Una reserva de mi calendario pisa visitas de amigos"),
  // No sale en la lista de preferencias (no se apaga), pero el tipo lo pide.
  aviso_de_prueba: tx("Aviso de prueba"),
  prorroga_solicitada: tx("Un guardia pide seguir después de su turno"),
  prorroga_respondida: tx("Responden la prórroga de turno que pedí"),
  app_actualizada: tx("La app se actualiza a una versión nueva"),
  servicio_por_pagar: tx("Llega el día de pagar un servicio de mi vivienda"),
  residencia_cambiada: tx("Me marcan como no residente porque llega un inquilino líder"),
};

export async function obtenerPreferenciasDeAviso(): Promise<PreferenciaDeAviso[]> {
  const { data, error } = await supabase.rpc("avisos_de_cada_uno");

  if (error) throw error;

  return (data ?? []).map((fila) => ({
    motivo: fila.motivo,
    emoji: EMOJI[fila.motivo] ?? "🔔",
    etiqueta: ETIQUETA_MOTIVO[fila.motivo] ?? fila.motivo,
    porApp: fila.por_app ?? true,
    porCorreo: fila.por_correo ?? false,
    porWhatsapp: fila.por_whatsapp ?? false,
    porPush: fila.por_push ?? true,
    configurable: fila.configurable ?? true,
  }));
}

export async function guardarPreferenciaDeAviso(params: {
  motivo: MotivoNotificacion;
  porApp: boolean;
  porCorreo: boolean;
  porWhatsapp: boolean;
  /** Sin decirlo, se queda el que había (la base lo respeta así). */
  porPush?: boolean;
}) {
  const { error } = await supabase.rpc("guardar_aviso", {
    p_motivo: params.motivo,
    p_por_app: params.porApp,
    p_por_correo: params.porCorreo,
    p_por_whatsapp: params.porWhatsapp,
    p_por_push: params.porPush,
  });

  if (error) throw error;
}

/** La app dice que el push de este aviso le llegó. Solo cuenta para los propios. */
export async function confirmarAvisoRecibido(notificacionId: string): Promise<void> {
  const { error } = await supabase.rpc("confirmar_aviso_recibido", {
    p_notificacion_id: notificacionId,
  });
  if (error) throw error;
}
