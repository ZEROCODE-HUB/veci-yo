import { supabase } from "@/shared/services/supabase";
import type { AlojamientoConfig } from "../types";

/**
 * Ficha del alojamiento de una vivienda en renta corta.
 *
 * Era la misma para todas: "Departamento de 2 habitaciones, 1 cama queen, 1
 * cama individual", 4 huéspedes, 1 estacionamiento, sin mascotas y apto para
 * niños.
 *
 * Se arma con tres tablas —la suscripción, la tipología y los permisos de la
 * vivienda— y se leía haciendo tres consultas desde el cliente. Eso dejaba
 * fuera al huésped, que no puede leer ninguna de las tres: la pantalla le
 * decía "esta vivienda todavía no tiene ficha" cuando sí la tenía.
 *
 * Ahora lo resuelve `ficha_alojamiento` en la base, que devuelve exactamente
 * estos ocho campos --los seis de siempre y el horario de check-in, que hasta
 * el 01/10/2026 se configuraba y no llegaba a ninguna pantalla--. La suscripción no se abre entera a propósito: guarda el
 * estado comercial del anfitrión —si está activa, cuántas verificaciones le
 * quedan, quién se la verificó—, que no es asunto de quien se aloja.
 */
/**
 * `HH:mm` a partir del `time` de Postgres, que llega como `HH:mm:ss`.
 *
 * Los segundos no significan nada en un horario de entrada y ensucian la
 * frase: «de 15:00:00 a 20:00:00».
 */
function recortarHora(valor: string | null | undefined): string | null {
  if (!valor) return null;
  return valor.slice(0, 5);
}

export async function obtenerAlojamientoConfigRequest(
  unidadId: string,
): Promise<AlojamientoConfig | null> {
  if (!unidadId) return null;

  const { data, error } = await supabase
    .rpc("ficha_alojamiento", { p_unidad_id: unidadId })
    .maybeSingle();

  if (error) throw error;
  // Sin suscripción de renta corta no hay ficha que mostrar.
  if (!data) return null;

  return {
    descripcion: data.descripcion ?? "",
    numHabitaciones: data.num_habitaciones ?? 0,
    // Sin dato es «sin fijar», no 0: el anfitrión veía 1 para la misma columna.
    maxHuespedes: data.max_huespedes ?? null,
    estacionamientos: data.estacionamientos,
    permiteMascotas: data.permite_mascotas ?? false,
    aptoNinos: data.apto_ninos ?? false,
    checkinDesde: recortarHora(data.checkin_desde),
    checkinHasta: recortarHora(data.checkin_hasta),
  };
}

export interface LibroHuespedDatos {
  wifiName?: string;
  wifiPassword?: string;
  doorPassword?: string;
  instructions?: string;
  notes?: string;
}

/**
 * El libro del alojamiento: wifi, instrucciones y notas del anfitrion.
 *
 * Es lo que un huesped viene a buscar, y sin embargo se leia de un store en
 * memoria: la pantalla anunciaba "Tu Guestbook aun esta vacio" aunque el
 * anfitrion lo hubiera cargado.
 *
 * Las contrasenas no viajan aqui. `wifi_password_secret` y
 * `puerta_password_secret` apuntan a Vault, y se piden aparte para que no
 * queden en una respuesta que se cachea.
 */
async function claveDeMiReserva(unidadId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("clave_puerta_de_mi_estancia", { p_unidad_id: unidadId });
  // Un fallo no es «sin clave de reserva»: si no, se enseñaría la de la vivienda.
  if (error) throw error;
  return typeof data === "string" && data ? data : null;
}

/**
 * Solo la clave de la puerta, para la pantalla de inicio del huésped
 * (04/12/2026, el cliente: «la clave grande, arriba»). La de su reserva manda
 * sobre la de la vivienda, como en el libro. Las dos funciones de la base solo
 * la entregan con la estancia en curso: sin ella, nulo.
 */
export async function obtenerClaveDeMiPuerta(unidadId: string): Promise<string | null> {
  if (!unidadId) return null;
  const deLaReserva = await claveDeMiReserva(unidadId);
  if (deLaReserva) return deLaReserva;
  const { data, error } = await supabase.rpc("credenciales_alojamiento", { p_unidad_id: unidadId });
  if (error) throw error;
  const credenciales = Array.isArray(data) ? data[0] : data;
  return credenciales?.puerta_password || null;
}

export async function obtenerLibroHuesped(
  unidadId: string,
): Promise<LibroHuespedDatos | null> {
  if (!unidadId) return null;

  const { data, error } = await supabase
    .from("libro_huesped")
    .select("wifi_nombre, instrucciones, notas")
    .eq("unidad_id", unidadId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  // Las contrasenas se piden aparte, y la base decide si las da: el anfitrion
  // siempre, el huesped **solo desde el dia de entrada**. Hasta ahora no se
  // pedian nunca, asi que la pantalla decia "Red abierta" de un wifi que si
  // tiene clave.
  const { data: claves } = await supabase.rpc("credenciales_alojamiento", {
    p_unidad_id: unidadId,
  });
  const credenciales = Array.isArray(claves) ? claves[0] : claves;
  /*
    La clave de SU reserva, si el anfitrión puso una (16/10/2026). Manda sobre
    la de la vivienda; sin ella, la de siempre.
  */
  const claveDeLaReserva = await claveDeMiReserva(unidadId);

  return {
    wifiName: data.wifi_nombre ?? undefined,
    wifiPassword: credenciales?.wifi_password ?? undefined,
    doorPassword: claveDeLaReserva || credenciales?.puerta_password || undefined,
    instructions: data.instrucciones ?? undefined,
    notes: data.notas ?? undefined,
  };
}

/** El código de la estancia para el QR, o `null` si no hay ninguna vigente. */
export interface CodigoDeAcceso {
  codigo: string;
  fechaDesde: string;
  fechaHasta: string;
  condominio: string;
  unidad: string;
}

/**
 * El código del QR de la estancia de quien pregunta (14/10/2026). Sale al
 * cerrar el preregistro; la portería lo escanea para encontrar la estancia.
 */
export async function miCodigoDeAcceso(unidadId: string): Promise<CodigoDeAcceso | null> {
  const { data, error } = await supabase.rpc("mi_codigo_de_acceso", {
    p_unidad_id: unidadId,
  });
  if (error) throw error;
  const fila = (data ?? [])[0];
  if (!fila?.codigo) return null;
  return {
    codigo: fila.codigo,
    fechaDesde: fila.fecha_desde,
    fechaHasta: fila.fecha_hasta,
    condominio: fila.condominio,
    unidad: fila.unidad,
  };
}
