import { tx } from "@/shared/idioma";
import { supabase } from "@/shared/services/supabase";
import { comprobarFormato, comprobarTamano, tipoDeArchivo } from "@/shared/services/archivos";
import type { GestionZona, ZonaComunConfig } from "@/stores/zonas-store";
import type { ReservaZona, PersonaReserva, ZonaComun } from "@/shared/types";
import type { Database } from "@/shared/types/database.types";
import {
  borrarArchivo,
  segundosDeEnlace,
  subirArchivo,
  urlTemporal,
  type ArchivoElegido,
} from "@/shared/services/archivos";
import { ahora, formatDate, haciaLaBase } from "@/shared/utils";

type EstadoReservaDB = Database["public"]["Enums"]["estado_reserva"];
type TipoParticipanteDB = Database["public"]["Enums"]["tipo_participante"];
type TipoZonaDB = Database["public"]["Enums"]["tipo_zona"];
type AsistenciaDB = Database["public"]["Enums"]["asistencia_participante"];

/**
 * El prototipo tenía TRES entidades para la misma zona común —`ZonaComun`,
 * `ZonaComunConfig` y `GestionZona`— con campos equivalentes de nombre distinto
 * (`reglamento`/`reglas`, `duracionMaximaMin`/`duracionMaximaMin`) y tipos
 * incompatibles para el mismo concepto (`horariosDisponibles` era `Horario[]`
 * en una y `string[]` en otra).
 *
 * En la base es una sola tabla. Este archivo deriva de ella las tres formas que
 * consumen las pantallas, para no reescribirlas todas de una vez.
 */

const SELECT_ZONA = `
  id, nombre, tipo, descripcion, emoji, imagen_path,
  horario_apertura, horario_cierre, dias_habilitados,
  duracion_minima_min, duracion_maxima_min, tiempo_min_entre_reservas,
  capacidad_maxima, cupos_simultaneos, usa_slots, elige_numero,
  requiere_aprobacion, condiciones_aprobacion,
  permite_estancia_corta, permite_estancia_larga,
  monto_garantia, costo_limpieza, costo_reserva, moneda,
  reglamento, reglamento_archivo_path, reglamento_archivo_nombre, activa, condominio_id,
  personas_por_reserva, reservas_activas_maximas, limite_reservas_por,
  anticipacion_minima_horas, plazo_adjunto_horas, plazo_adjunto_minutos,
  fechas:zona_fecha_especial ( fecha, tipo, motivo, hora_apertura, hora_cierre ),
  recursos:zona_recurso ( numero, nombre )
` as const;

const SELECT_RESERVA = `
  id, zona_id, unidad_id, numero, numero_recurso, fecha, hora_inicio, hora_fin,
  estado, acompanantes, comentarios, comprobante_path, motivo_rechazo,
  solicitada_por, resuelta_por, resuelta_en, reglamento_aceptado_en, reglamento_aceptado,
  unidad:unidad_id ( codigo ),
  zona:zona_id ( nombre, requiere_aprobacion ),
  participantes:participante_reserva ( id, nombre, tipo, asistencia )
` as const;

/*
  Las dos formas, deducidas de las consultas que las traen --las mismas que se
  usan de verdad mas abajo, no unas escritas aparte para sacarles el tipo--. El
  `as const` de arriba es lo que lo hace posible: sin el, la constante es un
  `string` y lo que vuelve no tiene forma.
*/
const consultaDeZonas = () => supabase.from("zona_comun").select(SELECT_ZONA);
type FilaDeZona = NonNullable<
  Awaited<ReturnType<typeof consultaDeZonas>>["data"]
>[number];

const consultaDeReservas = () =>
  supabase.from("reserva_zona").select(SELECT_RESERVA);
type FilaDeReserva = NonNullable<
  Awaited<ReturnType<typeof consultaDeReservas>>["data"]
>[number];

/**
 * Las etiquetas con las que la app llama a cada estado. Se exporta para poder
 * comprobar contra ella quien ocupa una franja: la base excluye `cancelada` y
 * `rechazada`, y la pantalla tiene que excluir exactamente esas dos.
 */
export const ESTADO_DESDE_BASE: Record<EstadoReservaDB, string> = {
  pendiente: "Pendiente",
  aprobada: "Aprobado",
  rechazada: "Rechazado",
  en_curso: "En curso",
  finalizada: "Finalizado",
  cancelada: "Cancelado",
};

export const ESTADO_HACIA_BASE: Record<string, EstadoReservaDB> = {
  Pendiente: "pendiente",
  Aprobado: "aprobada",
  Aprobada: "aprobada",
  Rechazado: "rechazada",
  Rechazada: "rechazada",
  "En curso": "en_curso",
  Finalizado: "finalizada",
  Finalizada: "finalizada",
  Cancelado: "cancelada",
  Cancelada: "cancelada",
};

const PARTICIPANTE_DESDE_BASE: Record<TipoParticipanteDB, string> = {
  residente: "Residente",
  visitante: "Visitante",
  huesped_temporal: "Huésped Temporal",
};

export const PARTICIPANTE_HACIA_BASE: Record<string, TipoParticipanteDB> = {
  Residente: "residente",
  Visitante: "visitante",
  "Huésped Temporal": "huesped_temporal",
};

/** `llego: boolean | 'salio'` era un tri-estado disfrazado de booleano. */
function asistenciaDesdeBase(valor: AsistenciaDB): boolean | "salio" {
  if (valor === "salio") return "salio";
  return valor === "presente";
}

export function asistenciaHaciaBase(valor: boolean | "salio"): AsistenciaDB {
  if (valor === "salio") return "salio";
  return valor ? "presente" : "pendiente";
}

function idNumerico(uuid: string): number {
  let hash = 0;
  for (let i = 0; i < uuid.length; i += 1) hash = (hash * 31 + uuid.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

const hhmm = (v: string | null) => (v ? v.slice(0, 5) : "");

// ---------------------------------------------------------------------------
// Zonas
// ---------------------------------------------------------------------------

/** Los nombres de las zonas iguales en orden de número; vacío el que no lo tiene. */
export function nombresPorNumero(recursos: { numero: number; nombre: string }[], cuantas: number): string[] {
  return Array.from({ length: Math.max(cuantas, 0) }, (_, i) => recursos.find((r) => r.numero === i + 1)?.nombre ?? "");
}

function mapearGestionZona(fila: FilaDeZona): GestionZona {
  return {
    id: fila.id,
    nombre: fila.nombre,
    tipo: fila.tipo ?? "",
    descripcion: fila.descripcion ?? "",
    imagen: fila.imagen_path ?? null,
    horarioApertura: hhmm(fila.horario_apertura),
    horarioCierre: hhmm(fila.horario_cierre),
    duracionMinimaMin: fila.duracion_minima_min ?? 0,
    duracionMaximaMin: fila.duracion_maxima_min ?? 0,
    tiempoMinimoEntreReservas: fila.tiempo_min_entre_reservas ?? 0,
    capacidadMaxima: fila.capacidad_maxima ?? 0,
    // La columna no admite vacío (por defecto 1 en la base): no hay respaldo
    // que poner aquí.
    cuposSimultaneos: fila.cupos_simultaneos,
    // Con su nombre, que es como los pinta el formulario. Llegaban «0…6» y se
    // comparaban con «Lunes»: al editar, ningún día salía marcado.
    diasHabilitados: diasConNombre(fila.dias_habilitados ?? []),
    fechasEspeciales: (fila.fechas ?? []).map((f) => ({
      fecha: f.fecha,
      tipo: f.tipo,
      motivo: f.motivo ?? "",
      horaApertura: hhmm(f.hora_apertura) || undefined,
      horaCierre: hhmm(f.hora_cierre) || undefined,
    })),
    montoGarantia: Number(fila.monto_garantia ?? 0),
    costoLimpieza: Number(fila.costo_limpieza ?? 0),
    costoReserva: Number(fila.costo_reserva ?? 0),
    // La base la completa con la del edificio (zona_comun_moneda_del_edificio).
    moneda: fila.moneda ?? "",
    activa: fila.activa ?? true,
    usaSlots: fila.usa_slots ?? false,
    eligeNumero: fila.elige_numero ?? false,
    personasPorReserva: fila.personas_por_reserva ?? 0,
    reservasActivasMaximas: fila.reservas_activas_maximas ?? 0,
    limiteReservasPor: fila.limite_reservas_por ?? "vivienda",
    anticipacionMinimaHoras: fila.anticipacion_minima_horas ?? 0,
    plazoAdjuntoMinutos: fila.plazo_adjunto_minutos ?? (fila.plazo_adjunto_horas ?? 0) * 60,
    nombresDeZonas: nombresPorNumero(fila.recursos ?? [], fila.cupos_simultaneos),
    /*
      Faltaba: el formulario arrancaba siempre con la aprobación apagada, así
      que guardar una zona de pago por cualquier otro motivo le quitaba la
      aprobación y borraba sus condiciones (16/10/2026).
    */
    requiereAprobacion: fila.requiere_aprobacion ?? false,
    permiteCorta: fila.permite_estancia_corta ?? true,
    permiteLarga: fila.permite_estancia_larga ?? true,
    condicionesAprobacion: fila.condiciones_aprobacion ?? "",
    // La clave del icono elegido. La columna se llama `emoji` por historia.
    emoji: fila.emoji ?? "",
    reglamento: fila.reglamento ?? "",
    reglamentoArchivo: fila.reglamento_archivo_path ?? null,
    reglamentoArchivoNombre: fila.reglamento_archivo_nombre ?? null,
  } as GestionZona;
}

/**
 * Devuelve la interseccion de las dos formas que conviven en las pantallas:
 * `ZonaComunConfig` la usan los formularios y `ZonaComun` las tarjetas. Es la
 * herencia de haber tenido tres tipos para la misma entidad.
 */
/**
 * Franjas en las que se puede reservar, a partir del horario de la zona y de
 * su duracion maxima: "08:00 - 10:00", "10:00 - 12:00"...
 *
 * El prototipo las traia fijas por zona en `zonasComunesConfigInit`. Al quitar
 * ese mock quedaron en `[]`, con lo que el selector de horas no ofrecia nada;
 * se generan aqui a partir de lo que la zona tiene configurado.
 */
export function franjas(
  apertura: string | null,
  cierre: string | null,
  /**
   * Cuánto dura cada franja. Ya resuelta: si la zona no la tiene, quien llama
   * pone la del edificio (`zona_duracion_maxima_por_defecto`). Aquí había un
   * 120 de respaldo, y otras pantallas suponían 60 o 240 para lo mismo.
   */
  duracionMin: number,
  /**
   * Cada cuanto empieza una franja. Por defecto, cada duracion: franjas
   * pegadas, que es como se generaban.
   *
   * La grilla de la pantalla de la zona ofrece **medias horas** --06:00,
   * 06:30, 07:00...-- y este desplegable solo tenia horas enteras, asi que
   * pulsar «+ Reservar» en cualquier fila de :30 abria el formulario con la
   * hora **en blanco**: el valor llegaba, no encontraba opcion que empezara
   * asi, y se caia a "". La mitad de las filas de la grilla no se podian
   * llevar su hora, y el usuario tenia que elegirla otra vez sin entender por
   * que.
   */
  pasoMin?: number | null,
): string[] {
  if (!apertura || !cierre) return [];

  const aMinutos = (hora: string) => {
    const [h, m] = hora.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  const aTexto = (minutos: number) =>
    `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

  const inicio = aMinutos(apertura);
  const fin = aMinutos(cierre);
  const paso = duracionMin;
  const salto = pasoMin && pasoMin > 0 ? pasoMin : paso;
  if (fin <= inicio || paso <= 0) return [];

  const resultado: string[] = [];
  // La condicion se queda en `desde + paso <= fin`: no se ofrece una franja
  // que se salga del horario de cierre.
  for (let desde = inicio; desde + paso <= fin; desde += salto) {
    resultado.push(`${aTexto(desde)} - ${aTexto(desde + paso)}`);
  }
  return resultado;
}

function mapearZonaConfig(fila: FilaDeZona): ZonaComunConfig & ZonaComun {
  return {
    id: fila.id,
    nombre: fila.nombre,
    emoji: fila.emoji ?? "🏛️",
    descripcion: fila.descripcion ?? "",
    imagen: fila.imagen_path ?? null,
    /*
      Las franjas ya no se calculan aquí: dependen de la duración por defecto y
      de cada cuánto empieza una franja, y esos dos los decide el edificio
      (`zona_duracion_maxima_por_defecto`, `zona_franja_minutos`). Las arma el
      formulario de reserva, que sí tiene los parámetros, con `franjas()`.
    */
    horariosDisponibles: [],
    reglas: fila.reglamento ?? "",
    capacidadMaxima: fila.capacidad_maxima ?? 0,
    requiereAprobacion: fila.requiere_aprobacion ?? false,
    /*
      Qué hace falta para que se la aprueben. No es el reglamento --eso son las
      normas de uso de la zona-- sino el criterio con el que alguien va a decir
      que sí o que no: pedido por el cliente el 02/10/2026.
    */
    condicionesAprobacion: fila.condiciones_aprobacion ?? "",
    // No admite vacío en la base: sin respaldo.
    disponibles: fila.cupos_simultaneos,
    total: fila.cupos_simultaneos,
    usaSlots: fila.usa_slots ?? false,
    eligeNumero: fila.elige_numero ?? false,
    nombresDeZonas: nombresPorNumero(fila.recursos ?? [], fila.cupos_simultaneos),
    personasPorReserva: fila.personas_por_reserva ?? 0,
    plazoAdjuntoMinutos: fila.plazo_adjunto_minutos ?? (fila.plazo_adjunto_horas ?? 0) * 60,
    // `restringida_huesped` era la negacion de esta misma columna y se
    // elimino: una idea, una columna.
    permiteCorta: fila.permite_estancia_corta ?? true,
    permiteLarga: fila.permite_estancia_larga ?? true,
    // `ZonaCard` consume la forma `ZonaComun`, que nombra estos dos campos
    // distinto que `ZonaComunConfig`. Es la herencia de tener tres tipos para
    // la misma entidad; se completan aqui hasta unificarlos.
    /*
      0 = la zona no la tiene puesta. Quien la usa pone entonces la del
      edificio (`zona_duracion_maxima_por_defecto`). Era un 60 aquí, 120 en las
      franjas y 240 al crear una zona: tres respaldos para lo mismo.
    */
    duracionMaximaMin: fila.duracion_maxima_min ?? 0,
    reglamento: fila.reglamento ?? "",
    reglamentoArchivo: fila.reglamento_archivo_path ?? null,
    reglamentoArchivoNombre: fila.reglamento_archivo_nombre ?? null,
    // La grilla de horas libres iba de 08:00 a 22:00 fija, sin mirar cuando
    // abre cada zona.
    horarioApertura: hhmm(fila.horario_apertura),
    horarioCierre: hhmm(fila.horario_cierre),
    // El formulario mostraba "$5 USD por persona" y "$100 USD" fijos, mientras
    // la zona guarda sus importes en la moneda del condominio.
    costoReserva: Number(fila.costo_reserva ?? 0),
    costoLimpieza: Number(fila.costo_limpieza ?? 0),
    montoGarantia: Number(fila.monto_garantia ?? 0),
    moneda: fila.moneda ?? null,
    // Lo que decide si un día se puede reservar: la grilla no lo miraba.
    diasHabilitados: fila.dias_habilitados ?? undefined,
    fechasEspeciales: (fila.fechas ?? []).map((f) => ({
      fecha: f.fecha,
      tipo: f.tipo,
      motivo: f.motivo ?? undefined,
      horaApertura: hhmm(f.hora_apertura) || undefined,
      horaCierre: hhmm(f.hora_cierre) || undefined,
    })),
  } as ZonaComunConfig & ZonaComun;
}

/**
 * `condominioId`: el del rol activo. Sin él salían las zonas de todos los
 * edificios donde la persona tiene un rol (20/11/2026, cuenta multirol).
 */
export async function obtenerZonas(condominioId?: string) {
  let consulta = consultaDeZonas().is("deleted_at", null);
  if (condominioId) consulta = consulta.eq("condominio_id", condominioId);
  const { data, error } = await consulta.order("nombre");

  if (error) throw error;
  const filas = data ?? [];

  const gestion: Record<string, GestionZona> = {};
  const config: Record<string, ZonaComunConfig & ZonaComun> = {};
  for (const fila of filas) {
    gestion[fila.id] = mapearGestionZona(fila);
    config[fila.id] = mapearZonaConfig(fila);
  }
  return { gestion, config };
}

/**
 * Los días de la semana como los guarda la base: 0 es domingo, que es lo que
 * devuelve `extract(dow)` y lo que mira el disparador al reservar.
 */
const NOMBRE_DEL_DIA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export function diasConNombre(dias: number[]): string[] {
  return dias.map((d) => NOMBRE_DEL_DIA[d]).filter(Boolean);
}

export function diasConNumero(nombres: string[]): number[] {
  return nombres
    .map((n) => NOMBRE_DEL_DIA.indexOf(n))
    .filter((d) => d >= 0)
    .sort((a, b) => a - b);
}

/** Una excepción del calendario de la zona, como la escribe el formulario. */
export interface FechaEspecialDeZona {
  fecha: string;
  tipo: string;
  motivo: string;
  horaApertura?: string;
  horaCierre?: string;
}

/**
 * Guarda una zona **entera**: sus datos, sus fechas especiales y su imagen.
 *
 * El formulario pinta las tres cosas y solo se guardaba la primera: los días
 * habilitados y las fechas especiales no viajaban, y la imagen se quedaba en
 * la vista previa --`subirImagenDeZona` estaba escrita y nadie la llamaba--.
 * La administración veía «creada con éxito» y al volver no estaba nada de eso
 * (13/10/2026).
 *
 * Devuelve el uuid de la zona.
 */
export async function guardarZonaEntera(datos: {
  /** Vacío: es un alta. */
  zonaId?: string;
  zona: DatosZona;
  fechas: FechaEspecialDeZona[];
  /** Una imagen recién elegida, todavía en el dispositivo. */
  imagenNueva?: { uri: string } | null;
  /**
   * El documento del reglamento: uno recién elegido se sube; `null` quita el
   * que había; sin la clave no se toca (Para Claude 201).
   */
  reglamentoArchivo?: ArchivoElegido | null;
  /** El nombre de cada una de las zonas iguales, por número (18/11/2026). */
  nombresDeZonas?: string[];
}): Promise<string> {
  const zonaId = datos.zonaId
    ? (await actualizarZona(datos.zonaId, datos.zona), datos.zonaId)
    : await crearZona(datos.zona);

  if (datos.nombresDeZonas) {
    // Se reemplazan todos: son pocos y así un número que ya no existe se va.
    const { error: errorBorrar } = await supabase.from("zona_recurso").delete().eq("zona_id", zonaId);
    if (errorBorrar) throw errorBorrar;
    const filas = datos.nombresDeZonas
      .map((nombre, i) => ({ zona_id: zonaId, numero: i + 1, nombre: nombre.trim() }))
      .filter((f) => f.nombre);
    if (filas.length) {
      const { error: errorNombres } = await supabase.from("zona_recurso").insert(filas);
      if (errorNombres) throw errorNombres;
    }
  }

  const { error } = await supabase.rpc("guardar_fechas_de_zona", {
    p_zona_id: zonaId,
    p_fechas: datos.fechas.map((f) => ({
      fecha: f.fecha,
      tipo: f.tipo,
      motivo: f.motivo,
      hora_apertura: f.horaApertura || null,
      hora_cierre: f.horaCierre || null,
    })),
  });
  if (error) throw error;

  if (datos.imagenNueva?.uri) {
    const respuesta = await fetch(datos.imagenNueva.uri);
    const tipo = tipoDeArchivo(respuesta.headers.get("content-type"), datos.imagenNueva.uri);
    /*
      Los bytes, no el blob (29/10/2026): en Android un blob viaja a Storage
      como «text/plain» aunque se le diga el tipo, y la subida fallaba con «mime
      type text/plain is not supported». Es lo que ya hace `subirArchivo`.
    */
    const archivo = await respuesta.arrayBuffer();
    await subirImagenDeZona(zonaId, archivo, tipo);
  }

  if (datos.reglamentoArchivo !== undefined) {
    await guardarDocumentoDelReglamento(
      datos.zona.condominioId,
      zonaId,
      datos.reglamentoArchivo,
    );
  }

  return zonaId;
}

const BUCKET_REGLAMENTOS = "reglamentos";

/**
 * El documento del reglamento de una zona (Para Claude 201, 01/11/2026).
 *
 * Va al bucket del reglamento del edificio, en su carpeta: lo leen los mismos
 * que leen aquel (`puede_ver_reglamento`) y lo sube la administración. `null`
 * lo quita. Si la fila no se puede apuntar, el archivo subido se retira.
 */
async function guardarDocumentoDelReglamento(
  condominioId: string,
  zonaId: string,
  archivo: ArchivoElegido | null,
) {
  const { data: antes } = await supabase
    .from("zona_comun")
    .select("reglamento_archivo_path")
    .eq("id", zonaId)
    .maybeSingle();
  const anterior = antes?.reglamento_archivo_path ?? null;

  let ruta: string | null = null;
  if (archivo) {
    await comprobarFormato("reglamento", tipoDeArchivo(archivo.tipoMime, archivo.nombre), "El reglamento");
    ({ ruta } = await subirArchivo({
      bucket: BUCKET_REGLAMENTOS,
      // El primer segmento es el edificio: es lo que lee la política.
      carpeta: `${condominioId}/zonas`,
      archivo,
    }));
  }

  const { error } = await supabase
    .from("zona_comun")
    .update({
      reglamento_archivo_path: ruta,
      reglamento_archivo_nombre: archivo ? archivo.nombre || "Reglamento" : null,
    })
    .eq("id", zonaId);
  if (error) {
    if (ruta) await borrarArchivo(BUCKET_REGLAMENTOS, ruta).catch(() => {});
    throw error;
  }
  if (anterior && anterior !== ruta) {
    await borrarArchivo(BUCKET_REGLAMENTOS, anterior).catch(() => {});
  }
}

/** URL temporal para abrir el documento del reglamento de una zona. */
export function urlDocumentoDelReglamento(ruta: string) {
  return urlTemporal({ bucket: BUCKET_REGLAMENTOS, ruta });
}

/** Si en este edificio las reservas de zonas de pago piden comprobante (Para Claude 202). */
export async function sePidenComprobantes(condominioId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("comprobantes_en_zonas", {
    p_condominio_id: condominioId,
  });
  if (error) throw error;
  return data !== false;
}

/** Y lo elige la administración en Permisos. */
export async function guardarComprobantesEnZonas(condominioId: string, permitir: boolean) {
  const { error } = await supabase.rpc("guardar_comprobantes_en_zonas", {
    p_condominio_id: condominioId,
    p_permitir: permitir,
  });
  if (error) throw error;
}

export interface DatosZona {
  condominioId: string;
  nombre: string;
  tipo?: string;
  descripcion?: string;
  emoji?: string;
  horarioApertura?: string;
  horarioCierre?: string;
  diasHabilitados?: number[];
  duracionMinimaMin?: number;
  duracionMaximaMin?: number;
  tiempoMinimoEntreReservas?: number;
  /** Vacía o en cero no limita (`respetar_aforo_de_zona`). */
  capacidadMaxima?: number | null;
  cuposSimultaneos?: number;
  usaSlots?: boolean;
  eligeNumero?: boolean;
  requiereAprobacion?: boolean;
  /** Qué hace falta para que se la aprueben. Solo si la requiere. */
  condicionesAprobacion?: string;
  permiteCorta?: boolean;
  permiteLarga?: boolean;
  montoGarantia?: number;
  costoLimpieza?: number;
  costoReserva?: number;
  moneda?: string;
  reglamento?: string;
  activa?: boolean;
  /** 18/11/2026: los límites que parametriza la administración. */
  personasPorReserva?: number | null;
  reservasActivasMaximas?: number | null;
  limiteReservasPor?: "vivienda" | "persona";
  anticipacionMinimaHoras?: number;
  plazoAdjuntoMinutos?: number | null;
}

/**
 * De que campo de `DatosZona` sale cada columna.
 *
 * Escrito a mano porque no hay forma de deducirlo: `haciaFila` compone algunas
 * --`condiciones_aprobacion` mira dos campos-- y hace falta saber **si la
 * persona dijo algo** de esa columna, no que valor salio.
 */
const COLUMNA_DE: Record<string, keyof DatosZona> = {
  nombre: "nombre",
  tipo: "tipo",
  descripcion: "descripcion",
  emoji: "emoji",
  horario_apertura: "horarioApertura",
  horario_cierre: "horarioCierre",
  dias_habilitados: "diasHabilitados",
  duracion_minima_min: "duracionMinimaMin",
  duracion_maxima_min: "duracionMaximaMin",
  tiempo_min_entre_reservas: "tiempoMinimoEntreReservas",
  capacidad_maxima: "capacidadMaxima",
  cupos_simultaneos: "cuposSimultaneos",
  usa_slots: "usaSlots",
  elige_numero: "eligeNumero",
  requiere_aprobacion: "requiereAprobacion",
  // Sale de `requiereAprobacion`: al apagarla hay que borrarlas, y eso tiene
  // que llegar aunque nadie haya escrito en el campo del texto.
  condiciones_aprobacion: "requiereAprobacion",
  permite_estancia_corta: "permiteCorta",
  permite_estancia_larga: "permiteLarga",
  monto_garantia: "montoGarantia",
  costo_limpieza: "costoLimpieza",
  costo_reserva: "costoReserva",
  moneda: "moneda",
  reglamento: "reglamento",
  activa: "activa",
  personas_por_reserva: "personasPorReserva",
  reservas_activas_maximas: "reservasActivasMaximas",
  limite_reservas_por: "limiteReservasPor",
  anticipacion_minima_horas: "anticipacionMinimaHoras",
  plazo_adjunto_horas: "plazoAdjuntoMinutos",
  plazo_adjunto_minutos: "plazoAdjuntoMinutos",
};

function haciaFila(datos: Partial<DatosZona>) {
  return {
    nombre: datos.nombre,
    // `tipo` es el enum `tipo_zona` desde 20260923240000.
    tipo: (datos.tipo || null) as TipoZonaDB | null,
    descripcion: datos.descripcion ?? null,
    emoji: datos.emoji ?? null,
    horario_apertura: datos.horarioApertura || null,
    horario_cierre: datos.horarioCierre || null,
    dias_habilitados: datos.diasHabilitados,
    duracion_minima_min: datos.duracionMinimaMin,
    duracion_maxima_min: datos.duracionMaximaMin,
    tiempo_min_entre_reservas: datos.tiempoMinimoEntreReservas,
    capacidad_maxima: datos.capacidadMaxima,
    cupos_simultaneos: datos.cuposSimultaneos,
    usa_slots: datos.usaSlots,
    elige_numero: datos.eligeNumero,
    requiere_aprobacion: datos.requiereAprobacion,
    // Vacío va a null, y solo si de verdad hay aprobación: la base rechaza
    // unas condiciones en una zona que se confirma sola.
    condiciones_aprobacion: datos.requiereAprobacion
      ? datos.condicionesAprobacion?.trim() || null
      : null,
    // Faltaban en `haciaFila`: el formulario del administrador las pintaba,
    // se podian cambiar y no se guardaban nunca.
    permite_estancia_corta: datos.permiteCorta,
    permite_estancia_larga: datos.permiteLarga,
    monto_garantia: datos.montoGarantia,
    costo_limpieza: datos.costoLimpieza,
    costo_reserva: datos.costoReserva,
    // Vacía, la base le pone la del edificio: aquí se escribía «COP»
    // aunque el edificio cobrara en otra (Parametrización, 25/10/2026).
    moneda: datos.moneda || null,
    reglamento: datos.reglamento ?? null,
    activa: datos.activa,
    // 0 o vacío: sin límite.
    personas_por_reserva: datos.personasPorReserva || null,
    reservas_activas_maximas: datos.reservasActivasMaximas || null,
    limite_reservas_por: datos.limiteReservasPor,
    anticipacion_minima_horas: datos.anticipacionMinimaHoras,
    // En minutos desde el 23/11/2026; el de horas, redondeado, para lo que aún lo lea.
    plazo_adjunto_minutos: datos.plazoAdjuntoMinutos || null,
    plazo_adjunto_horas: datos.plazoAdjuntoMinutos ? Math.ceil(datos.plazoAdjuntoMinutos / 60) : null,
  };
}

export async function crearZona(datos: DatosZona) {
  const { data, error } = await supabase
    .from("zona_comun")
    .insert({
      ...haciaFila(datos),
      condominio_id: datos.condominioId,
      nombre: datos.nombre,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function actualizarZona(zonaId: string, datos: Partial<DatosZona>) {
  /*
    Solo las columnas cuyo campo de verdad se mando.

    `haciaFila` traduce **todo** el objeto, y lo que no viene sale como `null`.
    Para un alta es correcto --la fila nace con lo que se diga-- pero en una
    actualizacion parcial eso **borra lo que no se toco**: cambiar «permite
    estancia corta» dejaba la zona sin icono, sin descripcion y sin
    reglamento.

    Hoy no se notaba porque la pantalla manda siempre el formulario entero;
    salio al escribir un recorrido que actualiza campo a campo, que es lo que
    cualquier pantalla nueva va a querer hacer.

    Se filtra por **lo que venia en `datos`** y no por el valor resultante: un
    `null` puede ser lo que se quiere escribir --borrar las condiciones de
    aprobacion al quitar la aprobacion-- y tirarlo seria el error contrario.
  */
  const completa = haciaFila(datos);
  /*
    `Partial` y no `Object.fromEntries`: aquel devuelve un indice de cadenas y
    Supabase deja de reconocer la forma --«'undefined' is not assignable to
    type 'never'»--, que es el mismo motivo por el que un `select` concatenado
    pierde su tipo.
  */
  const fila: Partial<typeof completa> = {};
  for (const [columna, valor] of Object.entries(completa)) {
    const campo = COLUMNA_DE[columna];
    if (campo !== undefined && campo in datos) {
      (fila as Record<string, unknown>)[columna] = valor;
    }
  }

  const { error } = await supabase
    .from("zona_comun")
    .update(fila)
    .eq("id", zonaId);
  if (error) throw error;
}

/** Borrado lógico: las reservas históricas siguen apuntando a la zona. */
export async function eliminarZona(zonaId: string) {
  const { error } = await supabase
    .from("zona_comun")
    .update({ deleted_at: haciaLaBase(ahora()), activa: false })
    .eq("id", zonaId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Reservas
// ---------------------------------------------------------------------------

function mapearReserva(fila: FilaDeReserva, usuarioId?: string): ReservaZona {
  const participantes: PersonaReserva[] = (fila.participantes ?? []).map(
    (p) => ({
      uuid: p.id,
      nombre: p.nombre,
      llego: asistenciaDesdeBase(p.asistencia as AsistenciaDB),
      tipoParticipante:
        PARTICIPANTE_DESDE_BASE[p.tipo as TipoParticipanteDB] ?? "Residente",
    }),
  );

  const [anio, mes, dia] = (fila.fecha ?? "").split("-");

  return {
    uuid: fila.id,
    id: idNumerico(fila.id),
    zonaId: fila.zona_id,
    unidadId: fila.unidad_id,
    depto: fila.unidad?.codigo ?? "",
    nombre: fila.zona?.nombre ?? "",
    acompanantes: fila.acompanantes ?? 0,
    reservaNum: fila.numero ?? "",
    numeroRecurso: fila.numero_recurso ?? null,
    horario: `${hhmm(fila.hora_inicio)} - ${hhmm(fila.hora_fin)}`,
    estado: ESTADO_DESDE_BASE[fila.estado as EstadoReservaDB],
    personas: participantes,
    fecha: anio ? `${dia}/${mes}/${anio}` : undefined,
    comentarios: fila.comentarios ?? undefined,
    motivoRechazo: fila.motivo_rechazo ?? undefined,
    comprobante: fila.comprobante_path ?? null,
    requiereAprobacion: fila.zona?.requiere_aprobacion ?? false,
    // `fecha` va en dd/MM/yyyy porque es lo que se pinta; ordenarla como
    // texto ordenaria por dia, asi que se conserva tambien la fecha ISO.
    fechaIso: fila.fecha ?? undefined,
    solicitadaPor: fila.solicitada_por ?? undefined,
    reglamentoAceptadoEn: fila.reglamento_aceptado_en ?? undefined,
    reglamentoAceptado: fila.reglamento_aceptado ?? undefined,
    esMia: Boolean(usuarioId) && fila.solicitada_por === usuarioId,
  } as ReservaZona;
}

/**
 * Qué reservas se piden.
 *
 * `condominio` es el edificio entero, y es lo que necesita la administración
 * para aprobar y rechazar. `unidad` son las de una vivienda: lo que le toca a
 * quien entró como propietario, inquilino líder o huésped.
 *
 * Existe por la misma razón que en las visitas, y el mismo día: Marcela
 * administra el condominio y es propietaria de la 301, y su lista traía **once
 * reservas de la 102 y la 205 y ninguna suya**. La consulta pedía todo lo que
 * RLS permitiera, y RLS mira la identidad porque no conoce el rol activo.
 */
export type AmbitoReservas = "condominio" | "unidad";

export async function obtenerReservas(params: {
  ambito: AmbitoReservas;
  unidadIds: string[];
  /**
   * Con `condominio`, cuál (11/12/2026): quien administra o cuida varios
   * edificios veía en uno lo de todos.
   */
  condominioId?: string;
}): Promise<ReservaZona[]> {
  /**
   * `esMia` se resuelve aqui, comparando `solicitada_por` con quien tiene la
   * sesion abierta. Antes nadie la asignaba nunca y las tres pantallas que la
   * consultan caian a un respaldo que comparaba el nombre de la persona con
   * `reserva.nombre`, que es **el nombre de la zona**. Es decir: "Mis
   * reservas" mostraba 0 para todo el mundo, salvo que alguien se llamara
   * "Piscina".
   */
  const { data: sesion } = await supabase.auth.getSession();
  const usuarioId = sesion.session?.user.id;

  let consulta = consultaDeReservas();
  // La reserva no lleva edificio: lo tiene su zona. Sin `!inner` en el select,
  // que a un vecino le quitaría las reservas de zonas que ya no puede ver.
  if (params.ambito === "condominio" && params.condominioId) {
    const { data: zonas, error: errorZonas } = await supabase
      .from("zona_comun")
      .select("id")
      .eq("condominio_id", params.condominioId);
    if (errorZonas) throw errorZonas;
    if (!zonas?.length) return [];
    consulta = consulta.in("zona_id", zonas.map((z) => z.id));
  }
  if (params.ambito === "unidad") {
    // `in` con una lista vacía es sintaxis inválida en PostgREST: responde con
    // un error, no con cero filas.
    if (params.unidadIds.length === 0) return [];
    consulta = consulta.in("unidad_id", params.unidadIds);
  }

  const { data, error } = await consulta.order("fecha", { ascending: false });
  if (error) throw error;

  const reservas = (data ?? []).map((fila) => mapearReserva(fila, usuarioId));
  return conSolicitante(reservas);
}

/**
 * Quien pidio cada reserva, con el nombre que esa persona quiere mostrar.
 *
 * En una sola llamada, no una por fila. El nombre lo resuelve la base porque
 * leer el perfil de un vecino no esta permitido, y porque ahi vive la regla
 * del alias (`perfil.alias` siempre que exista, hueco 21).
 */
async function conSolicitante(reservas: ReservaZona[]): Promise<ReservaZona[]> {
  const ids = reservas.map((r) => r.uuid).filter(Boolean) as string[];
  if (ids.length === 0) return reservas;

  const { data, error } = await supabase.rpc("solicitantes_de_reservas", {
    p_reservas: ids,
  });
  if (error) throw error;

  const porId = new Map<string, string>();
  for (const fila of data ?? []) {
    if (fila.solicitante) porId.set(fila.reserva_id, fila.solicitante);
  }
  return reservas.map((r) => ({
    ...r,
    solicitante: r.uuid ? porId.get(r.uuid) : undefined,
  }));
}

export interface NuevaReserva {
  zonaId: string;
  unidadId: string;
  fecha: string; // dd/MM/yyyy
  horaInicio: string;
  horaFin: string;
  acompanantes?: number;
  comentarios?: string;
  /**
   * Quien reserva aceptó el reglamento de la zona (hueco 41). La base pone la
   * hora y copia el texto vigente: aquí solo se dice que sí.
   */
  aceptaReglamento?: boolean;
  participantes?: Array<{ nombre: string; tipo?: string }>;
  /**
   * El puesto elegido: la lavadora N°2. El formulario lo pedía como
   * obligatorio y no se mandaba, así que dos huéspedes podían reservar la
   * misma lavadora a la misma hora. La base lo vuelve a comprobar.
   */
  numeroRecurso?: number | null;
}

/**
 * A quién puede apuntar un huésped en una reserva de zona: las personas de su
 * estancia en esa vivienda, él incluido (hueco 42). La base no acepta otros.
 */
export async function nombresDeMiEstancia(unidadId: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("nombres_de_mi_estancia", {
    p_unidad_id: unidadId,
  });
  if (error) throw error;
  return (data ?? []).map(String);
}

export async function crearReserva(datos: NuevaReserva) {
  const [dia, mes, anio] = datos.fecha.split("/");
  const { data, error } = await supabase
    .from("reserva_zona")
    .insert({
      zona_id: datos.zonaId,
      unidad_id: datos.unidadId,
      fecha: `${anio}-${mes}-${dia}`,
      hora_inicio: datos.horaInicio,
      hora_fin: datos.horaFin,
      acompanantes: datos.acompanantes ?? 0,
      comentarios: datos.comentarios || null,
      numero_recurso: datos.numeroRecurso ?? null,
      reglamento_aceptado_en: datos.aceptaReglamento ? haciaLaBase(ahora()) : null,
      /*
        El número **no se manda**. Lo pone la base, con la secuencia de
        `asignar_numero_reserva`.

        La migración que lo movió ahí dejó el atajo abierto --el disparador solo
        actúa si el número llega vacío-- y la pantalla siguió sorteándolo, ahora
        con `Math.random()`. O sea que la secuencia no se usaba nunca y el
        comentario de aquí afirmaba algo que la línea de debajo deshacía, que es
        peor que no comentar nada.
      */
    })
    /*
      Se pide de vuelta el puesto y no el que se mando: si la reserva llega
      sin numero, es la base quien le asigna el primero libre, y la pantalla
      tiene que ensenar **el que toco**, no el que se pidio.
    */
    .select("id, numero, numero_recurso, estado")
    .single();
  if (error) throw error;

  if (datos.participantes?.length) {
    const { error: errorP } = await supabase.from("participante_reserva").insert(
      datos.participantes.map((p) => ({
        reserva_id: data.id,
        nombre: p.nombre,
        tipo: p.tipo ? PARTICIPANTE_HACIA_BASE[p.tipo] : "residente",
      })),
    );
    if (errorP) {
      /*
        La reserva ya estaba y su gente no: la base rechaza, por ejemplo, que
        un huésped apunte a alguien de fuera de su estancia (hueco 42). Se
        retira para no dejar una franja ocupada a medias; quien no puede
        borrarla --el huésped no tiene política de borrado-- la cancela.
      */
      const { count } = await supabase
        .from("reserva_zona")
        .delete({ count: "exact" })
        .eq("id", data.id);
      if (!count) {
        await supabase.from("reserva_zona").update({ estado: "cancelada" }).eq("id", data.id);
      }
      throw errorP;
    }
  }
  // Se devuelve el número que asignó la base: es el que hay que enseñar al
  // confirmar, y el que la persona citará al preguntar por su reserva.
  return {
    id: data.id as string,
    numero: (data.numero ?? "") as string,
    numeroRecurso: (data.numero_recurso ?? null) as number | null,
    /** «pendiente» si espera aprobación (29/10/2026: el aviso lo dice). */
    estado: data.estado as string,
  };
}

/**
 * Aprobar o rechazar deja constancia de quién resolvió y cuándo: la base lo
 * exige con un CHECK, porque es la decisión que habilita el uso de un espacio
 * pago y tiene que poder auditarse.
 */
export async function resolverReserva(
  reservaUuid: string,
  estado: string,
  motivoRechazo?: string,
) {
  const { data: sesion } = await supabase.auth.getSession();
  const estadoDB = ESTADO_HACIA_BASE[estado];
  const resuelve = estadoDB === "aprobada" || estadoDB === "rechazada";

  const { error } = await supabase
    .from("reserva_zona")
    .update({
      estado: estadoDB,
      ...(resuelve
        ? {
            resuelta_por: sesion.session?.user.id ?? null,
            resuelta_en: haciaLaBase(ahora()),
            motivo_rechazo: motivoRechazo ?? null,
          }
        : {}),
    })
    .eq("id", reservaUuid);
  if (error) throw error;
}

/** Edicion de los datos de la reserva por parte de la administracion. */
export async function actualizarReserva(
  reservaUuid: string,
  datos: {
    /** En ISO (`yyyy-MM-dd`) o en `dd/MM/yyyy`. */
    fecha?: string;
    horaInicio?: string;
    horaFin?: string;
    comentarios?: string;
    /** Cuántos van con quien reserva (18/11/2026: el vecino edita la suya). */
    acompanantes?: number;
  },
) {
  /*
    El formulario de la administración trabaja en ISO y esto partía siempre
    por «/»: componía `undefined-undefined-2026-10-20`, y **editar una
    reserva fallaba siempre**, con «invalid input syntax for type date» en
    pantalla (13/10/2026). Se aceptan las dos formas y cualquier otra se
    rechaza aquí, con palabras.
  */
  let fecha: string | undefined;
  if (datos.fecha) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha)) {
      fecha = datos.fecha;
    } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(datos.fecha)) {
      const [dia, mes, anio] = datos.fecha.split("/");
      fecha = `${anio}-${mes}-${dia}`;
    } else {
      throw new Error(tx("La fecha de la reserva no es válida."));
    }
  }
  const { data, error } = await supabase
    .from("reserva_zona")
    .update({
      fecha,
      hora_inicio: datos.horaInicio,
      hora_fin: datos.horaFin,
      comentarios: datos.comentarios,
      acompanantes: datos.acompanantes,
    })
    .eq("id", reservaUuid)
    .select("id");
  if (error) throw error;
  if (!data?.length) {
    throw new Error(tx("No tienes permiso para cambiar esa reserva."));
  }
}

/**
 * Cancela una reserva: la deja en `cancelada`, no la borra.
 *
 * La pantalla llamaba a `eliminarReserva`, que hace un `delete`. Para un
 * residente funciona; para un **huesped no**, porque no tiene politica de
 * borrado --solo de actualizacion, y a proposito--. Y un `delete` sin politica
 * **devuelve exito y no borra nada**: el boton decia "listo" y la reserva
 * seguia en pie, ocupando la franja.
 *
 * Cancelar es ademas lo correcto para todos. Una reserva que existio es un
 * hecho: la zona estuvo apartada, alguien no pudo usarla, y puede haber un
 * comprobante de pago colgando. `estado_reserva` ya tiene `cancelada` desde el
 * primer dia; lo que faltaba era usarla.
 */
export async function cancelarReserva(reservaUuid: string) {
  const { data, error } = await supabase
    .from("reserva_zona")
    .update({ estado: "cancelada" })
    .eq("id", reservaUuid)
    .select("id");
  if (error) throw error;
  // Un `update` que la política no deja tocar responde éxito con cero filas:
  // se dice, en vez de dar por cancelada una reserva que sigue en pie.
  if (!data?.length) {
    throw new Error(tx("No se pudo cancelar la reserva. Pide ayuda a la administración."));
  }
}

/** Borrado de verdad. Lo usa la administracion para limpiar, no el usuario. */
export async function eliminarReserva(reservaUuid: string) {
  const { error } = await supabase
    .from("reserva_zona")
    .delete()
    .eq("id", reservaUuid);
  if (error) throw error;
}

export async function actualizarParticipante(
  participanteUuid: string,
  datos: { nombre?: string; llego?: boolean | "salio"; tipoParticipante?: string },
) {
  const { error } = await supabase
    .from("participante_reserva")
    .update({
      nombre: datos.nombre,
      asistencia:
        datos.llego !== undefined ? asistenciaHaciaBase(datos.llego) : undefined,
      tipo: datos.tipoParticipante
        ? PARTICIPANTE_HACIA_BASE[datos.tipoParticipante]
        : undefined,
    })
    .eq("id", participanteUuid);
  if (error) throw error;
}

/**
 * El «Registro de asistentes» de la portería (15/10/2026, maqueta
 * `ZonaDetallesPage`): cambia a quienes ya estaban --nombre, tipo, si llegó o
 * salió-- y añade los reemplazos de quien salió, que llegan sin `uuid`.
 *
 * No borra a nadie: la portería no tiene permiso de borrado, y quien salió
 * sigue siendo constancia de que estuvo.
 */
export async function guardarAsistentes(
  reservaUuid: string,
  personas: PersonaReserva[],
) {
  for (const p of personas.filter((p) => p.uuid)) {
    await actualizarParticipante(p.uuid!, {
      nombre: p.nombre,
      llego: p.llego,
      tipoParticipante: p.tipoParticipante,
    });
  }
  const nuevas = personas.filter((p) => !p.uuid && p.nombre.trim());
  if (nuevas.length) {
    const { error } = await supabase.from("participante_reserva").insert(
      nuevas.map((p) => ({
        reserva_id: reservaUuid,
        nombre: p.nombre.trim(),
        tipo: PARTICIPANTE_HACIA_BASE[p.tipoParticipante] ?? "visitante",
        asistencia: asistenciaHaciaBase(p.llego),
      })),
    );
    if (error) throw error;
  }
}

/**
 * El residente sube el comprobante y la administración aprueba a mano.
 *
 * Una foto o un PDF: el tipo sale del archivo. Se escribía todo como
 * `image/jpeg`, y un PDF quedaba guardado como una foto que no abría.
 */
export async function subirComprobante(reservaUuid: string, archivo: ArrayBuffer, tipoRecibido: string) {
  const tipo = tipoDeArchivo(tipoRecibido) || "image/jpeg";
  const extension = tipo === "application/pdf" ? "pdf" : tipo === "image/png" ? "png" : "jpg";
  const ruta = `${reservaUuid}/comprobante-${Date.now()}.${extension}`;
  const { error } = await supabase.storage
    .from("reservas")
    .upload(ruta, archivo, { contentType: tipo, upsert: true });
  if (error) throw error;

  const { error: errorFila } = await supabase
    .from("reserva_zona")
    .update({ comprobante_path: ruta })
    .eq("id", reservaUuid);
  if (errorFila) throw errorFila;
  return ruta;
}

/**
 * El comprobante elegido en la pantalla (15/10/2026, hueco 10): no había
 * ningún botón que llamara a `subirComprobante`. Al llegar, la base avisa a
 * la administración.
 */
export async function enviarComprobante(reservaUuid: string, archivo: ArchivoElegido) {
  const respuesta = await fetch(archivo.uri);
  // Los bytes, no el blob: en Android el blob llega a Storage como
  // «text/plain» (29/10/2026).
  const contenido = await respuesta.arrayBuffer();
  return subirComprobante(reservaUuid, contenido, tipoDeArchivo(archivo.tipoMime, archivo.nombre || archivo.uri));
}

/**
 * Una URL temporal para mirar el comprobante.
 *
 * El bucket es privado y sus dos politicas cuelgan de `puede_ver_reserva`, asi
 * que esto solo devuelve algo a quien ya podia verlo: quien reservo y la
 * administracion, que es quien aprueba.
 */
export async function urlComprobante(ruta: string, segundos?: number) {
  const { data, error } = await supabase.storage
    .from("reservas")
    .createSignedUrl(ruta, segundos ?? (await segundosDeEnlace()));
  if (error) throw error;
  return data.signedUrl;
}

/**
 * La foto de una zona común.
 *
 * Hasta el 03/10/2026 esto no existía: `ImageUploadCard` devolvía el uri local
 * del dispositivo, el formulario lo guardaba en su estado y ahí moría.
 * `zona_comun.imagen_path` se leía y **no la escribía nadie**, así que el
 * administrador subía una foto, la veía en la vista previa, guardaba, y al
 * volver no estaba. Ni siquiera había bucket donde ponerla.
 *
 * La ruta empieza por el uuid de la zona: de ahí derivan las políticas de
 * Storage quién puede verla, igual que las fotos de una visita.
 */
export async function subirImagenDeZona(
  zonaUuid: string,
  archivo: ArrayBuffer,
  tipoRecibido: string,
): Promise<string> {
  // Normalizado: en el celular llega a veces «image/jpg» o vacío (29/10/2026).
  const contentType = tipoDeArchivo(tipoRecibido);
  // Los tipos, de la lista `archivo_formatos` (29/10/2026): se dicen antes
  // de elegir (`useFormatoDeArchivo`) y se comprueban aquí.
  await comprobarFormato("foto_zona", contentType, tx("La imagen"));
  // El tope es el de la plataforma (`archivo_tamano_maximo_mb`); aquí había
  // un 5 propio (Parametrización, 25/10/2026).
  await comprobarTamano(archivo.byteLength);

  const extension = contentType.split("/")[1];
  /*
    Con la hora dentro: el bucket admite `upsert`, pero una ruta fija haría que
    la imagen vieja se quedara en la caché del navegador y pareciera que no se
    guardó. Con nombre nuevo cada vez, lo que se ve es siempre lo último.
  */
  const ruta = `${zonaUuid}/imagen-${Date.now()}.${extension}`;

  const { error } = await supabase.storage
    .from("zonas")
    .upload(ruta, archivo, { contentType, upsert: true });
  if (error) throw error;

  const { error: errorFila } = await supabase
    .from("zona_comun")
    .update({ imagen_path: ruta })
    .eq("id", zonaUuid);
  if (errorFila) throw errorFila;

  return ruta;
}

/** Una URL temporal para verla. El bucket es privado, como los otros cuatro. */
export async function urlImagenDeZona(ruta: string, segundos?: number) {
  const { data, error } = await supabase.storage
    .from("zonas")
    .createSignedUrl(ruta, segundos ?? (await segundosDeEnlace()));
  if (error) throw error;
  return data.signedUrl;
}

export { formatDate };

/** Una franja tomada de una zona, sin decir de quién es. */
export interface FranjaOcupada {
  /** ISO `yyyy-MM-dd`, tal como la devuelve la base. */
  fecha: string;
  /** `HH:mm`. */
  desde: string;
  hasta: string;
  propia: boolean;
  /**
   * Qué puesto de la zona ocupa --la lavadora N°2--. `null` en las zonas de
   * un solo puesto y en las reservas anteriores a que el número se guardara.
   */
  numero: number | null;
}

/**
 * Las franjas tomadas de una zona entre dos fechas.
 *
 * `reserva_zona_lectura` solo entrega a un vecino **sus propias** reservas
 * —de quién es la piscina el sábado no es asunto suyo—, así que la grilla de
 * disponibilidad le salía entera vacía y todas las franjas decían
 * "+ Reservar". `ocupacion_zona()` devuelve lo tomado sin decir de quién es.
 */
export async function obtenerOcupacion(
  zonaId: string,
  desde: string,
  hasta: string,
): Promise<FranjaOcupada[]> {
  const { data, error } = await supabase.rpc("ocupacion_zona", {
    p_zona_id: zonaId,
    p_desde: desde,
    p_hasta: hasta,
  });
  if (error) throw error;

  return (data ?? []).map((fila) => ({
    fecha: fila.fecha,
    desde: String(fila.hora_inicio).slice(0, 5),
    hasta: String(fila.hora_fin).slice(0, 5),
    propia: Boolean(fila.propia),
    numero: fila.numero_recurso ?? null,
  }));
}
