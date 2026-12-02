/**
 * Vocabulario de la interfaz de visitas: etiquetas, iconos y listas de opcion.
 *
 * Vivia en `src/data/visitasMockData.ts` mezclado con veinte visitas
 * inventadas. Esto no es mock -- son los textos que la pantalla muestra -- pero
 * tampoco es dato compartido: pertenece a la feature.
 *
 * `TORRES` y `DEPARTAMENTOS` ya se reemplazaron por `useUnidadesDisponibles`,
 * los tipos de documento salen de la base y los de vehiculo de la lista
 * `tipos_de_vehiculo` (`useLista`).
 */
import { tx } from "@/shared/idioma";
import { colors as paleta } from "@/config";

export const TIPOS_VISITA = [
  "amigos",
  "temporal",
  "permanente",
  "huesped-temporal",
] as const;

export const TIPO_LABELS: Record<string, string> = {
  // «Amigos - Familiares» (13/11/2026, observación del tester).
  amigos: "Amigos - Familiares",
  temporal: "Profesional Temporal",
  permanente: "Profesional Permanente",
  "huesped-temporal": "Huésped Temporal",
};

/**
 * Qué es cada profesional (18/11/2026, pedido del cliente: «hacer aclaración
 * entre profesional permanente y temporal»).
 */
export const TIPO_EXPLICACION: Record<string, string> = {
  permanente:
    tx("Viene siempre los mismos días de la semana, sin fecha de fin: la empleada de la casa, el chofer, la niñera, el profesor."),
  temporal:
    tx("Viene un día concreto a hacer un trabajo: el electricista, el pintor, un domicilio. Se registra cada vez que viene."),
};

export const TIPO_ICONS: Record<string, string> = {
  amigos: "🏠",
  temporal: "👷",
  permanente: "👩‍⚕️",
  "huesped-temporal": "🏨",
};

export const TIPO_EMOJIS: Record<string, string> = {
  amigos: "🏠",
  temporal: "👷",
  permanente: "👩‍⚕️",
  "huesped-temporal": "🏨",
};

/*
  Los cuatro estados del enum `estado_visita`, y solo esos. La lista decia
  'Pendiente', 'Aceptado', 'Rechazado' e 'Ingresado': dos de ellos --'Aceptado'
  y 'Rechazado'-- no existen en el esquema ni en ninguna columna, asi que
  filtrar por ellos no devolvia nada nunca. El esquema es la fuente de verdad.
*/
export const ESTADOS_VISITA = [
  "Programada",
  "Ingresado",
  "Finalizado",
  "Cancelado",
] as const;

export const FILTROS_ESTADO_VISITA = [
  { value: "Programada", label: "Programada", color: paleta.textMuted },
  { value: "Ingresado", label: "Ingresado", color: paleta.success },
  { value: "Finalizado", label: "Finalizado", color: paleta.secondary },
  { value: "Cancelado", label: "Cancelado", color: paleta.danger },
] as const;

export const TIMELINE_STEPS = [
  "preregistroEnviado",
  "documentacionCompleta",
  "terminosAceptados",
  "verificacionPasada",
  "trasideEntrada",
  "trasideSalida",
] as const;
