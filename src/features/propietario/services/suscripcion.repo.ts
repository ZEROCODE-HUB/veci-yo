import { tx } from "@/shared/idioma";
import {
  ahora,
  desdeLaBase,
  formatDateInput,
  formatDateTime,
  haciaLaBase as instanteHaciaLaBase,
} from "@/shared/utils";
import { motivoDeLaFuncion } from "@/shared/services/errorDeFuncion";
import { supabase } from "@/shared/services/supabase";
import { haciaElFormulario, haciaLaBase } from "./visitasDeHuesped";

/**
 * La suscripción de renta corta de una vivienda.
 *
 * Vivía entera en memoria: un `Record<number, {activa}>` de Zustand que se
 * ponía a true con un `setTimeout` de milisegundo y medio y se perdía al
 * recargar. La tabla `suscripcion_renta_corta` existía desde el principio y
 * nadie la consultaba, así que la puerta de entrada de todo el módulo de renta
 * corta —incluido el historial de visitas, que también la miraba— dependía de
 * una bandera que no sobrevivía a cerrar la app.
 *
 * El cobro sigue sin pasarela: eso no se finge aquí ni se anuncia.
 */

export interface Suscripcion {
  id: string;
  estado: "activa" | "vencida" | "cancelada";
  iniciadaEn: string;
  verificacionesBase: number;
  /**
   * El día en que la renta corta deja de funcionar, si ya se pidió la baja.
   *
   * Al darse de baja **no se corta el servicio en el momento**: se respeta el
   * mes que ya está pagado, así que aquí va el último día de ese periodo. Nulo
   * mientras nadie ha pedido la baja. Decisión del cliente del 29/09/2026.
   */
  canceladaEn: string | null;
  /**
   * Las noches que acepta el anfitrión por estancia (24/10/2026): el
   * calendario de la nueva reserva no deja elegir fuera. Máximo nulo = sin
   * máximo.
   */
  estanciaMinimaNoches: number;
  estanciaMaximaNoches: number | null;
  /**
   * Los estacionamientos que el anfitrión ofrece a sus huéspedes (hueco 17).
   * Nulo = no los indicó y no limita; 0 = ninguno.
   */
  estacionamientosHuesped: number | null;
  /** Cuántas personas caben (hueco 28): el tope de una reserva. Nulo = sin fijar. */
  maxHuespedes: number | null;
}

/**
 * Lo que el edificio impone y lo que solo advierte.
 *
 * `permiteRentaCorta` es la autorización y **bloquea**: sin ella la base
 * rechaza el alta. Los dos números son advertencia, por decisión del KT
 * (flujo 4.1 paso 5); ya se implementaron una vez como bloqueo y hubo que
 * deshacerlo.
 */
export interface LimitesDelCondominio {
  permiteRentaCorta: boolean;
  estanciaMinimaNoches: number | null;
  capacidadMaxima: number | null;
}

export async function obtenerSuscripcion(
  unidadId: string,
): Promise<Suscripcion | null> {
  const { data, error } = await supabase
    .from("suscripcion_renta_corta")
    .select("id, estado, iniciada_en, verificaciones_base, cancelada_en, estancia_minima_noches, estancia_maxima_noches, estacionamientos_huesped, max_huespedes")
    .eq("unidad_id", unidadId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    estado: data.estado,
    iniciadaEn: data.iniciada_en,
    verificacionesBase: data.verificaciones_base,
    canceladaEn: data.cancelada_en,
    estanciaMinimaNoches: data.estancia_minima_noches ?? 1,
    estanciaMaximaNoches: data.estancia_maxima_noches ?? null,
    estacionamientosHuesped: data.estacionamientos_huesped,
    maxHuespedes: data.max_huespedes ?? null,
  };
}

/*
  `suscripcionVigente` y `hoyEnIso` viven en `suscripcionVigente.ts`, sin
  importar nada de la plataforma. Este archivo trae el cliente de Supabase, que
  arrastra React Native, y las pruebas unitarias corren en Node: importarlo desde
  una prueba revienta con «Flow is not supported». Una regla que no se puede
  probar sin montar la aplicación es una regla que no se prueba.
*/

export async function obtenerLimites(
  unidadId: string,
): Promise<LimitesDelCondominio | null> {
  const { data, error } = await supabase.rpc("limites_del_condominio", {
    p_unidad_id: unidadId,
  });
  if (error) throw error;

  const fila = Array.isArray(data) ? data[0] : data;
  if (!fila) return null;

  return {
    permiteRentaCorta: fila.permite_renta_corta ?? true,
    estanciaMinimaNoches: fila.estancia_minima_noches ?? null,
    capacidadMaxima: fila.capacidad_maxima ?? null,
  };
}

/**
 * Activa la renta corta de una vivienda.
 *
 * Lo decide la base (`activar_suscripcion_renta_corta`): quién puede, y que la
 * fila es una por vivienda —si ya tuvo el servicio se reactiva la misma—.
 * Antes eran dos escrituras sueltas desde aquí, un `update` o un `insert`
 * según lo que se leyera un momento antes.
 */
/**
 * El propietario confirma «no vivo en esta vivienda» antes de pagar la renta
 * corta (29/10/2026, D-70): deja de ser residente y queda como anfitrión
 * primario. La base lo rechaza si alguien más vive en ella.
 */
/** Si el edificio deja alquilar por noches esta vivienda (13/11/2026). */
export async function edificioAutorizaRentaCorta(unidadId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("autorizacion_renta_corta", { p_unidad_id: unidadId });
  if (error) throw error;
  return data !== false;
}

export async function prepararParaAlquilar(unidadId: string): Promise<void> {
  const { error } = await supabase.rpc("preparar_para_alquilar", { p_unidad_id: unidadId });
  if (error) throw error;
}

export async function activarSuscripcion(unidadId: string): Promise<void> {
  const { error } = await supabase.rpc("activar_suscripcion_renta_corta", {
    p_unidad_id: unidadId,
  });
  if (error) throw error;
}

/**
 * Da de baja la renta corta **respetando el mes ya pagado**.
 *
 * Decisión del cliente del 29/09/2026: quien pagó el mes completo no lo pierde
 * al pulsar. Si queda periodo pagado, sigue funcionando hasta su último día;
 * si no, se corta hoy.
 *
 * Hasta el 09/10/2026 eso se calculaba aquí, con el reloj del teléfono, y se
 * escribía con un `update` directo. Ahora lo calcula la base con el día del
 * edificio (`cancelar_suscripcion_renta_corta`), que es además quien deja de
 * aceptar huéspedes cuando ese día pasa.
 *
 * Devuelve el día en que deja de funcionar, que es lo que la pantalla tiene que
 * decirle a quien se da de baja.
 */
export async function cancelarSuscripcion(
  unidadId: string,
): Promise<{ terminaEn: string; inmediata: boolean }> {
  const { data, error } = await supabase.rpc("cancelar_suscripcion_renta_corta", {
    p_unidad_id: unidadId,
  });
  if (error) throw error;

  const fila = Array.isArray(data) ? data[0] : data;
  if (!fila) throw new Error(tx("Esta vivienda no tiene renta corta."));
  return { terminaEn: fila.termina_en, inmediata: fila.inmediata };
}

/**
 * El horario de entrada que permite el edificio a esa vivienda, en `HH:mm`
 * (vacío: sin límite). Con él se le dice al anfitrión si el suyo queda
 * recortado (hueco 51).
 */
export async function horarioDelEdificio(
  unidadId: string,
): Promise<{ desde: string; hasta: string }> {
  const { data, error } = await supabase
    .rpc("reglas_de_estancia", { p_unidad_id: unidadId })
    .maybeSingle();
  if (error) throw error;
  return {
    desde: (data?.checkin_desde ?? "").slice(0, 5),
    hasta: (data?.checkin_hasta ?? "").slice(0, 5),
  };
}

/** Una estancia de huésped que todavía no terminó. */
export interface ReservaPendiente {
  id: string;
  /** yyyy-MM-dd */
  desde: string | null;
  hasta: string | null;
  titular: string;
}

/**
 * Las estancias de la vivienda que todavía no terminaron (hueco 47,
 * 27/10/2026): al dar de baja la renta corta se le dice al anfitrión cuáles le
 * quedan, porque no se cancelan solas.
 */
export async function reservasPendientes(unidadId: string): Promise<ReservaPendiente[]> {
  const { data, error } = await supabase
    .from("visita")
    .select("id, fecha_desde, fecha_hasta, invitados:invitado ( nombre, es_titular )")
    .eq("unidad_id", unidadId)
    .eq("tipo", "huesped_temporal")
    .is("deleted_at", null)
    .in("estado", ["programada", "ingresada"])
    .gte("fecha_hasta", formatDateInput(ahora()))
    .order("fecha_desde");
  if (error) throw error;
  return (data ?? []).map((v) => ({
    id: v.id,
    desde: v.fecha_desde,
    hasta: v.fecha_hasta,
    titular: v.invitados?.find((i) => i.es_titular)?.nombre ?? tx("Huésped por confirmar"),
  }));
}

/**
 * Las advertencias que la pantalla tiene que mostrar para lo que el propietario
 * está configurando. Devuelve frases, no banderas: es lo que se pinta.
 */
export function advertencias(
  limites: LimitesDelCondominio | null,
  configurado: { estanciaMinima: number; capacidad: number },
): string[] {
  if (!limites) return [];
  const avisos: string[] = [];

  if (
    limites.estanciaMinimaNoches !== null &&
    configurado.estanciaMinima < limites.estanciaMinimaNoches
  ) {
    avisos.push(
      tx`El edificio pide un mínimo de ${limites.estanciaMinimaNoches} ${
        limites.estanciaMinimaNoches === 1 ? "noche" : "noches"
      } y estás configurando ${configurado.estanciaMinima}.`,
    );
  }

  if (
    limites.capacidadMaxima !== null &&
    configurado.capacidad > limites.capacidadMaxima
  ) {
    avisos.push(
      tx`El aforo máximo del edificio es de ${limites.capacidadMaxima} personas y estás configurando ${configurado.capacidad}.`,
    );
  }

  return avisos;
}


/**
 * Lo que el anfitrión configura de su alojamiento.
 *
 * Va todo en una sola llamada porque es un solo botón: si se guardara la
 * descripción y no el libro, el anfitrión se iría creyendo que dejó puesto el
 * wifi. Las contraseñas las cifra la base en Vault.
 */
export interface Alojamiento {
  descripcion: string;
  numHabitaciones: number;
  maxHuespedes: number;
  /** Vacío = sin indicar, no limita; 0 = ninguno (hueco 17). */
  estacionamientos: number | null;
  estanciaMinima: number;
  /** Vacío = sin máximo (24/10/2026). */
  estanciaMaxima: number | null;
  permiteMascotas: boolean;
  aptoNinos: boolean;
  visitasDeHuespedes: string;
  rnt: string;
  /*
    «Publicado en Airbnb/Booking», otras plataformas y PMS se quitaron (hueco
    18, 21/10/2026: «quitemos esas opciones»; las APIs no son públicas). Las
    columnas siguen en la base con lo que hubiera; no se mandan, y la función
    deja intacto lo que no recibe.
  */
  /** Ya no se escribe desde la app: los calendarios van en `guardarCalendario`. */
  icalUrl?: string;
  checkinDesde: string;
  checkinHasta: string;
  checkin24h: boolean;
  /** Hora de salida del último día, `HH:mm`; vacía con `checkout24h`. */
  checkoutHasta: string;
  checkout24h: boolean;
  tieneAntirruido: boolean;
  tieneNoFumar: boolean;
  tieneSensor: boolean;
  ocultarNumero: boolean;
  ocultarContacto: boolean;
  wifiNombre: string;
  wifiPassword: string;
  puertaPassword: string;
  instrucciones: string;
  notas: string;
}

export async function guardarAlojamiento(
  unidadId: string,
  datos: Alojamiento,
): Promise<void> {
  const { error } = await supabase.rpc("guardar_alojamiento", {
    p_unidad_id: unidadId,
    p_descripcion: datos.descripcion,
    p_num_habitaciones: datos.numHabitaciones,
    p_max_huespedes: datos.maxHuespedes,
    p_estancia_minima: datos.estanciaMinima,
    p_permite_mascotas: datos.permiteMascotas,
    p_apto_ninos: datos.aptoNinos,
    // Omitido cuando no se sabe traducir: el argumento que falta llega a la
    // funcion como `null`, y `null` alli significa «no toques esta columna».
    p_visitas_de_huespedes: haciaLaBase(datos.visitasDeHuespedes) ?? undefined,
    p_rnt: datos.rnt,
    p_ical_url: datos.icalUrl,
    p_checkin_desde: datos.checkinDesde,
    p_checkin_hasta: datos.checkinHasta,
    p_checkin_24h: datos.checkin24h,
    p_tiene_antirruido: datos.tieneAntirruido,
    p_tiene_no_fumar: datos.tieneNoFumar,
    p_tiene_sensor: datos.tieneSensor,
    p_ocultar_numero: datos.ocultarNumero,
    p_ocultar_contacto: datos.ocultarContacto,
    p_wifi_nombre: datos.wifiNombre,
    // Vacío no borra la que hay: el formulario llega vacío porque la
    // contraseña no se puede releer, no porque se quiera quitar.
    p_wifi_password: datos.wifiPassword || undefined,
    p_puerta_password: datos.puertaPassword || undefined,
    p_instrucciones: datos.instrucciones,
    p_notas: datos.notas,
  });
  if (error) throw error;

  // Aparte: en `guardar_alojamiento` un vacío no quita nada, y el máximo se
  // tiene que poder quitar (24/10/2026).
  const { error: errorMaximo } = await supabase.rpc("guardar_estancia_maxima", {
    p_unidad_id: unidadId,
    p_noches: datos.estanciaMaxima ?? 0,
  });
  if (errorMaximo) throw errorMaximo;

  // Igual con los estacionamientos (hueco 17): vacío es «sin indicar» y no
  // limita, 0 es «ninguno», y el vacío se tiene que poder volver a poner.
  const { error: errorEstacionamientos } = await supabase.rpc(
    "guardar_estacionamientos_huesped",
    { p_unidad_id: unidadId, p_cantidad: datos.estacionamientos as number },
  );
  if (errorEstacionamientos) throw errorEstacionamientos;

  // La salida, aparte (04/12/2026): la base la hace cumplir en la portería.
  const { error: errorSalida } = await supabase.rpc("guardar_horario_de_salida", {
    p_unidad_id: unidadId,
    p_cualquier_hora: datos.checkout24h,
    p_hasta: datos.checkout24h ? undefined : datos.checkoutHasta,
  });
  if (errorSalida) throw errorSalida;
}

/** Lo guardado, para rellenar el formulario al abrirlo. */
export async function obtenerAlojamiento(unidadId: string) {
  const { data, error } = await supabase
    .from("suscripcion_renta_corta")
    // Literal de una pieza a proposito: concatenado, el tipo generado no lo
    // entiende y `data` se vuelve un error de tipos.
    .select(
      "descripcion, num_habitaciones, max_huespedes, estacionamientos_huesped, estancia_minima_noches, estancia_maxima_noches, permite_mascotas, apto_ninos, visitas_de_huespedes, rnt, rnt_vence_en, ical_url, tiene_antirruido, tiene_no_fumar, tiene_sensor, ocultar_numero, ocultar_contacto, checkin_desde, checkin_hasta, checkin_24h, checkout_24h, checkout_hasta",
    )
    .eq("unidad_id", unidadId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  // El error se propaga: tragarselo dejaria el libro en blanco y el anfitrion
  // creeria que nunca lo cargo. Es el defecto de la correspondencia, que se
  // veia como una bandeja vacia.
  const { data: libro, error: errorLibro } = await supabase
    .from("libro_huesped")
    .select("wifi_nombre, instrucciones, notas")
    .eq("unidad_id", unidadId)
    .maybeSingle();
  if (errorLibro) throw errorLibro;

  return {
    descripcion: data.descripcion ?? "",
    numHabitaciones: data.num_habitaciones ?? 0,
    // Sin dato es «sin fijar», no un número: el huésped veía 0 y el anfitrión
    // 1 para la misma columna vacía. Quien lo pinta decide cómo decirlo.
    maxHuespedes: data.max_huespedes,
    estacionamientos: data.estacionamientos_huesped,
    estanciaMinima: data.estancia_minima_noches ?? 1,
    estanciaMaxima: data.estancia_maxima_noches ?? null,
    permiteMascotas: data.permite_mascotas ?? false,
    aptoNinos: data.apto_ninos ?? true,
    visitasDeHuespedes: haciaElFormulario(data.visitas_de_huespedes),
    rnt: data.rnt ?? "",
    rntVenceEn: data.rnt_vence_en ?? "",
    icalUrl: data.ical_url ?? "",
    tieneAntirruido: data.tiene_antirruido ?? false,
    tieneNoFumar: data.tiene_no_fumar ?? false,
    tieneSensor: data.tiene_sensor ?? false,
    ocultarNumero: data.ocultar_numero ?? false,
    ocultarContacto: data.ocultar_contacto ?? false,
    /*
      El horario de entrada de esta vivienda. Las tres columnas existian desde
      la primera migracion, el huesped ya las veia y el edificio ya las
      limitaba —y **no habia pantalla donde ponerlas**, porque la funcion de
      guardado no recibia los parametros.
    */
    checkinDesde: (data.checkin_desde ?? "").slice(0, 5),
    checkinHasta: (data.checkin_hasta ?? "").slice(0, 5),
    checkin24h: data.checkin_24h ?? false,
    checkoutHasta: (data.checkout_hasta ?? "").slice(0, 5),
    checkout24h: data.checkout_24h,
    wifiNombre: libro?.wifi_nombre ?? "",
    // Las contraseñas no se releen: el formulario las deja en blanco y solo
    // las reemplaza quien escribe una nueva.
    wifiPassword: "",
    puertaPassword: "",
    instrucciones: libro?.instrucciones ?? "",
    notas: libro?.notas ?? "",
  };
}

/** El precio vigente del plan para el país del condominio. */
export interface PrecioDelPlan {
  monto: number;
  moneda: string;
  periodicidad: "mensual" | "anual";
}

/**
 * Cuánto cuesta la renta corta en este edificio.
 *
 * Estaba escrito a mano en la pantalla —`$15.00`, dos veces, sin moneda—, así
 * que subir el precio exigía publicar la aplicación y en Colombia y en Perú
 * ese `$` no dice lo mismo. Ahora sale de `precio_plan`, que tiene un precio
 * por país y uno por defecto.
 */
export async function obtenerPrecioDelPlan(
  condominioId: string,
): Promise<PrecioDelPlan | null> {
  const { data, error } = await supabase
    .rpc("precio_del_plan", {
      p_clave: "renta_corta",
      p_condominio_id: condominioId || undefined,
    })
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    monto: Number(data.monto),
    moneda: String(data.moneda).trim(),
    periodicidad: data.periodicidad as PrecioDelPlan["periodicidad"],
  };
}

/**
 * Abre el período que se acaba de pagar.
 *
 * El importe **no se manda**: lo sella un disparador desde el precio vigente.
 * Quien opera la unidad puede escribir esta fila —es quien paga—, así que si
 * el importe viniera de aquí cualquiera podría abrir un período diciendo que
 * le cobraron cero.
 *
 * `referenciaPago` es el identificador de la pasarela. Va nulo mientras el
 * cobro sea simulado: todavía no hay ninguna pasarela integrada, y eso no se
 * finge aquí.
 */
export async function abrirPeriodoPagado(params: {
  suscripcionId: string;
  verificacionesBase: number;
  periodicidad: PrecioDelPlan["periodicidad"];
  referenciaPago?: string | null;
  /** El código de descuento que escribió; la base lo resuelve y lo aplica. */
  codigoDescuento?: string | null;
}): Promise<void> {
  const desde = ahora();
  const hasta = new Date(desde);
  if (params.periodicidad === "anual") {
    hasta.setFullYear(hasta.getFullYear() + 1);
  } else {
    hasta.setMonth(hasta.getMonth() + 1);
  }

  const iso = (fecha: Date) => formatDateInput(fecha);

  const { error } = await supabase.from("periodo_suscripcion").insert({
    suscripcion_id: params.suscripcionId,
    desde: iso(desde),
    hasta: iso(hasta),
    verificaciones_base: params.verificacionesBase,
    referencia_pago: params.referenciaPago ?? null,
    codigo_descuento: params.codigoDescuento?.trim() || null,
    pagado_en: instanteHaciaLaBase(ahora()),
  });

  if (error) throw error;
}

// ---------------------------------------------------------------------------
// El calendario del portal
// ---------------------------------------------------------------------------

/** Las plataformas que tienen calendario que leer (una reserva «directa» no). */
export type PlataformaCalendario = "airbnb" | "booking" | "otra";

export interface EstadoCalendario {
  plataforma: PlataformaCalendario;
  /** El enlace guardado. */
  url: string;
  /** Cuándo se leyó por última vez con éxito, en `dd/MM/yyyy HH:mm`. */
  sincronizadoEn: string | null;
  /** Por qué falló la última lectura. */
  error: string | null;
}

/**
 * Los calendarios de la vivienda, uno por plataforma, y cómo le fue a la
 * última lectura de cada uno (21/10/2026; antes había un solo enlace, el de
 * Airbnb).
 *
 * Existe porque un calendario que deja de funcionar lo hace **en silencio**: el
 * anfitrión sigue viendo su enlace guardado y cree que las reservas van a
 * entrar solas. Lo único que lo delata es cuándo se leyó por última vez.
 */
export async function obtenerCalendarios(
  unidadId: string,
): Promise<EstadoCalendario[]> {
  const { data, error } = await supabase.rpc("calendarios_de_unidad", {
    p_unidad_id: unidadId,
  });
  /*
    Quien no configura el alojamiento (el huésped, un residente) no tiene
    calendarios que ver: la base responde «Esa vivienda no es tuya». No es un
    fallo que enseñar --salía en rojo en Visitas, 25/11/2026--: no hay nada.
  */
  if (error && /no es tuya/i.test(error.message ?? "")) return [];
  if (error) throw error;

  return (data ?? [])
    .filter((c) => c.plataforma !== "directo")
    .map((c) => ({
      plataforma: c.plataforma as PlataformaCalendario,
      url: c.url,
      sincronizadoEn: c.sincronizado_en
        ? formatDateTime(desdeLaBase(c.sincronizado_en))
        : null,
      error: c.error ?? null,
    }));
}

/**
 * Guarda el enlace del calendario de una plataforma. Vacío lo desconecta: las
 * estancias que ya entraron se quedan.
 */
export async function guardarCalendario(
  unidadId: string,
  plataforma: PlataformaCalendario,
  url: string,
): Promise<void> {
  const limpio = url.trim();
  if (!limpio) {
    const { error } = await supabase
      .from("calendario_vivienda")
      .delete()
      .eq("unidad_id", unidadId)
      .eq("plataforma", plataforma);
    if (error) throw error;
    return;
  }
  const { error } = await supabase
    .from("calendario_vivienda")
    .upsert(
      { unidad_id: unidadId, plataforma, url: limpio },
      { onConflict: "unidad_id,plataforma" },
    );
  if (error) throw error;
}

export interface ResultadoSincronizacion {
  leidas: number;
  nuevas: number;
  actualizadas: number;
  problemas?: string[];
}

/**
 * Lee el calendario ahora y crea las estancias que falten.
 *
 * Lo que entra es media reserva —fechas y código, que es todo lo que Airbnb
 * manda— y nace con su titular en blanco para que el huésped lo rellene desde
 * su enlace de preregistro.
 */
export async function sincronizarCalendario(
  unidadId: string,
): Promise<ResultadoSincronizacion> {
  const { data, error } = await supabase.functions.invoke(
    "sincronizar-calendario",
    { body: { unidadId } },
  );
  if (error) {
    const detalle = await motivoDeLaFuncion(error);
    throw new Error(detalle ?? tx("No se pudo leer el calendario"));
  }
  return data as ResultadoSincronizacion;
}


/** Lo configurado para los recordatorios, al abrir el formulario. */
export async function obtenerRecordatorios(
  unidadId: string,
  /** `preregistro_recordatorio_dias_por_defecto`: lo que pasa si no hay nada guardado. */
  diasPorDefecto: number[],
) {
  /*
    Lectura aparte y no una columna más en `obtenerAlojamiento`: aquel `select`
    ya rozaba los 400 caracteres que admite `npm run lineas`, y no se puede
    partir en varias líneas porque entonces Supabase deja de deducir el tipo y
    `data` se vuelve un error. Separarlo es además coherente con el guardado,
    que también va por su cuenta.
  */
  const { data, error } = await supabase
    .from("suscripcion_renta_corta")
    .select("recordatorio_al_huesped, recordatorio_al_anfitrion, recordatorio_dias")
    .eq("unidad_id", unidadId)
    .maybeSingle();
  if (error) throw error;

  return {
    alHuesped: data?.recordatorio_al_huesped ?? true,
    alAnfitrion: data?.recordatorio_al_anfitrion ?? true,
    // Sin vivienda todavía, el formulario tiene que enseñar lo que va a
    // pasar, no una lista vacía: los días por defecto de la plataforma.
    dias: (data?.recordatorio_dias as number[] | null) ?? diasPorDefecto,
  };
}

/**
 * A quién avisar, y con cuánta antelación, cuando un huésped no termina su
 * preregistro.
 *
 * Va por su propia RPC y no dentro de `guardarAlojamiento` a propósito: aquella
 * toca el Vault --las claves del wifi y de la puerta-- y ya se rompió entera
 * una vez por un secreto huérfano, dejando al anfitrión sin poder guardar nada.
 * Si esto falla, lo que falla es esto.
 */
/**
 * Hasta cuándo vale el RNT de la vivienda (16/10/2026).
 *
 * La columna existía y se copiaba a `registro_turismo`, y nadie la podía
 * escribir. Aparte de `guardar_alojamiento` para no tocar su firma: solo el
 * dueño lo cambia, y eso lo exige `solo_el_dueno_cambia_el_rnt`.
 */
export async function guardarVencimientoRnt(
  unidadId: string,
  venceEn: string | null,
) {
  const { error } = await supabase
    .from("suscripcion_renta_corta")
    .update({ rnt_vence_en: venceEn })
    .eq("unidad_id", unidadId);
  if (error) throw error;
}

export async function guardarRecordatorios(
  unidadId: string,
  datos: { alHuesped: boolean; alAnfitrion: boolean; dias: number[] },
): Promise<void> {
  const { error } = await supabase.rpc("guardar_recordatorios_precheckin", {
    p_unidad_id: unidadId,
    p_al_huesped: datos.alHuesped,
    p_al_anfitrion: datos.alAnfitrion,
    p_dias: datos.dias,
  });
  if (error) throw error;
}

// Si el envío real a la TRA está encendido: `useEnvioRealDeLaTra` (28/10/2026).

/** Cómo está la conexión con la TRA de una vivienda. */
export interface EstadoTra {
  /** Si hay token guardado. **Nunca el token**: vive cifrado en el Vault. */
  tieneToken: boolean;
  /** Si los reportes salen de verdad al ministerio. */
  armado: boolean;
  /** Lo que falló en el último intento, si falló. */
  error: string | null;
}

/**
 * El estado de la TRA, para pintar la tarjeta del anfitrión.
 *
 * El token **no se devuelve nunca**, ni recortado: vive cifrado en el Vault y
 * lo único que la pantalla necesita saber es si lo hay. Por eso la pregunta va
 * por `tiene_token_tra`, que existe desde el 02/10/2026 para esto exactamente
 * y hasta hoy no la llamaba nadie.
 */
export async function obtenerEstadoTra(unidadId: string): Promise<EstadoTra> {
  const [token, fila] = await Promise.all([
    supabase.rpc("tiene_token_tra", { p_unidad_id: unidadId }),
    supabase
      .from("suscripcion_renta_corta")
      .select("tra_armado, tra_error")
      .eq("unidad_id", unidadId)
      .maybeSingle(),
  ]);

  if (token.error) throw token.error;
  if (fila.error) throw fila.error;

  return {
    tieneToken: Boolean(token.data),
    armado: Boolean(fila.data?.tra_armado),
    error: fila.data?.tra_error ?? null,
  };
}

/**
 * Guarda el token de la TRA, o lo quita.
 *
 * Una cadena vacía **desconecta**: suelta el secreto y desarma el reporte. No
 * arma nunca: eso es una decisión aparte, y por eso son dos funciones y no un
 * formulario con dos campos que se guardan juntos.
 */
export async function guardarTokenTra(
  unidadId: string,
  token: string,
): Promise<void> {
  /*
    Se manda la cadena recortada, vacia incluida: la funcion hace
    `nullif(btrim(coalesce(p_token,'')), '')`, asi que para ella vacio y nulo
    son lo mismo --desconectar-- y el tipo generado pide `string`.
  */
  const { error } = await supabase.rpc("guardar_token_tra", {
    p_unidad_id: unidadId,
    p_token: token.trim(),
  });
  if (error) throw error;
}

/**
 * Enciende o apaga los reportes de verdad al ministerio.
 *
 * Se escribe en la columna directamente porque la política de la tabla ya es
 * la correcta --`puede_configurar_alojamiento`-- y la regla que importa, que
 * no se arme sin token, vive en el disparador `tra_armado_necesita_token`: si
 * se intentara desde aquí sin token, la base lo rechaza y el motivo llega a la
 * pantalla.
 */
export async function armarTra(
  unidadId: string,
  armado: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("suscripcion_renta_corta")
    .update({ tra_armado: armado })
    .eq("unidad_id", unidadId);
  if (error) throw error;
}

/**
 * El porcentaje de un código de descuento (QA 23/10/2026). Si no vale, la base
 * dice por qué: no existe, venció o se agotó.
 */
export async function validarCodigoDescuento(codigo: string): Promise<number> {
  const { data, error } = await supabase.rpc("validar_codigo_descuento", { p_codigo: codigo });
  if (error) throw error;
  return data as number;
}

/** Un cupo del plan: cuántos trae cada mes y el paquete extra con su precio. */
export interface CupoDelPlan {
  alMes: number;
  paquete: number;
  precio: number | null;
  moneda: string | null;
}

/**
 * Lo que trae la renta corta de una vivienda. Desde el 03/12/2026 solo las
 * verificaciones de antecedentes tienen cupo; TRA y SIRE son ilimitados, y
 * solo en Colombia.
 */
export interface LoQueTraeElPlan {
  antecedentes: CupoDelPlan;
  traYSireIlimitados: boolean;
}

/**
 * Cuántas verificaciones trae el plan cada mes y el paquete extra, y si
 * incluye TRA y SIRE. Sin suscripción, lo que traería una nueva: se enseña al
 * suscribirse. Los ajustes no son públicos; la base los entrega solo a quien
 * configura la vivienda.
 */
/** Si la vivienda reporta a la TRA y al SIRE (solo Colombia). Lo decide la base. */
export async function obtenerSiReportaTraYSire(unidadId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("reporta_tra_y_sire_de_la_unidad", { p_unidad_id: unidadId });
  if (error) throw error;
  return data === true;
}

export async function obtenerLoQueTraeElPlan(unidadId: string): Promise<LoQueTraeElPlan | null> {
  const { data, error } = await supabase
    .rpc("lo_que_trae_la_renta_corta", { p_unidad_id: unidadId })
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    antecedentes: {
      alMes: data.antecedentes_al_mes,
      paquete: data.antecedentes_paquete,
      precio: data.antecedentes_precio === null ? null : Number(data.antecedentes_precio),
      moneda: data.antecedentes_moneda?.trim() ?? null,
    },
    traYSireIlimitados: data.tra_y_sire_ilimitados === true,
  };
}
