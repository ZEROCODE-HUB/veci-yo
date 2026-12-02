import { tx } from "@/shared/idioma";
import { supabase } from "@/shared/services/supabase";
import { motivoDeLaFuncion } from "@/shared/services/errorDeFuncion";
import { segundosDeEnlace } from "@/shared/services/archivos";

import type { Invitado, PlataformaReserva, VisitaItem, Vehiculo } from "@/shared/types";
import type { Database } from "@/shared/types/database.types";
import { formatTime } from "@/shared/utils";
import { ahora as ahoraEnElEdificio, desdeLaBase, haciaLaBase } from "@/shared/utils/reloj.util";
import {
  estadoDeLaVerificacion,
  motivoDeRevision,
  verificacionSuperada,
} from "../helpers/estadoDeLaVerificacion";

type TipoVisitaDB = Database["public"]["Enums"]["tipo_visita"];
type EstadoVisitaDB = Database["public"]["Enums"]["estado_visita"];
type TipoVehiculoDB = Database["public"]["Enums"]["tipo_vehiculo"];
type TipoDocumentoDB = Database["public"]["Enums"]["tipo_documento"];

/**
 * Traducción entre la base y la forma que consumen las pantallas.
 *
 * El tipo `VisitaItem` nació en el prototipo, sin base de datos: los ids eran
 * `Date.now()` y los invitados vivían en un array anónimo. Se conserva su forma
 * para no reescribir las pantallas de una vez, pero cada fila lleva ahora su
 * uuid real en `uuid` / `invitados[].uuid`, que es lo que usan las mutaciones.
 * Las operaciones por posición en el array quedaron eliminadas.
 */

/*
  `as const` para que Supabase deduzca el tipo de la respuesta a partir del
  literal: sin el, la constante es un `string` cualquiera y lo que vuelve no
  tiene forma, que era el motivo de que los mapeadores recibieran `any`. Con
  esto el tipo sale del esquema generado y no hay nada escrito a mano.
*/
/*
  `autorizacion_menor` apunta a `invitado` **dos veces** --el menor y el adulto
  que firma-- asi que la relacion se nombra con `!...fkey`. Sin eso PostgREST
  responde «more than one relationship was found» y **toda** la consulta falla:
  doce casos rojos en seis archivos, todos los que leen una visita.

  Y el comentario va aqui fuera: dentro del `select` viajaria como texto a
  PostgREST, y ademas los acentos graves cierran la cadena.
*/
const SELECT_VISITA = `
  id, tipo, estado, fecha_desde, fecha_hasta, huespedes_previstos, menores_previstos,
  trae_mascota, vehiculos_previstos, mascotas:mascota_visita ( id, tipo, nombre ),
  hora_estimada_llegada, hora_estimada_salida, ingreso_en, salida_en,
  instruccion_documento, aviso, es_evento, nombre_evento,
  para_administracion, dias_trabajo, profesion,
  anotaciones_ingreso, anotaciones_salida, codigo_acceso,
  precheckin_expira_en, precheckin_completado_en, precheckin_aviso, origen, plataforma,
  autorizada_por_nombre, anunciada_en, registrada_en_porteria, fotos_ingreso, fotos_salida, created_at,
  unidad:unidad_id ( id, codigo, torre:torre_id ( numero ),
                     miembros:membresia_unidad ( nombre, telefono, rol,
                                                 es_anfitrion_primario, activo,
                                                 datos_visibles ) ),
  invitados:invitado ( id, orden, nombre, apellidos, tipo_documento, documento_numero,
                       fecha_nacimiento, es_menor, tiene_tutela,
                       responsable_id, parentesco,
                       autorizacion:autorizacion_menor!autorizacion_menor_invitado_id_fkey ( id, archivo_path ),
                       terminos_aceptados, terminos_excepcion, terminos_aprobado_por,
                       reglamento_aceptado_en, incapacidad_declaracion,
                       incapacidad_declarado_por_invitado_id,
                       revision_anfitrion, revision_anfitrion_nota, usuario_id,
                       revision_menor,
                       llego, ingreso_en, salida_en,
                       verificacion:verificacion_documento (
                         estado, documento_original_path,
                         documento_reverso_path, documento_tomado_path ),
                       antecedentes:verificacion_antecedentes ( resultado, proveedor, respuesta ),
                       reportes:reporte_tra ( movimiento ),
                       legales:reporte_legal ( tipo, momento, estado ) ),
  vehiculos:vehiculo_visita ( id, placa, tipo, marca, color, responsable_invitado_id ),
  jornadas:jornada_visita ( id, fecha, ingreso_en, salida_en, fuera_de_dia )
` as const;

/**
 * La forma de lo que devuelve `SELECT_VISITA`, **deducida de la consulta**.
 *
 * Es un `select` de tres niveles --la visita, su unidad con los miembros, y los
 * invitados con su verificacion y sus reportes-- y escribir eso a mano seria una
 * segunda declaracion del esquema que se desincroniza sola. Se toma de la propia
 * consulta: lo que cambie en la base o en el `select` llega aqui sin tocar nada.
 *
 * Y la consulta es la que se usa de verdad en `obtenerVisitas`, no una escrita
 * aparte solo para sacarle el tipo: si fueran dos, podrian dejar de coincidir.
 */
const consultaDeVisitas = () => supabase.from("visita").select(SELECT_VISITA);
type FilaDeVisita = NonNullable<
  Awaited<ReturnType<typeof consultaDeVisitas>>["data"]
>[number];
type FilaDeInvitado = FilaDeVisita["invitados"][number];

/**
 * La base usa enums en minuscula y con guion bajo; la app heredo del prototipo
 * valores con guion medio y capitalizados. Se traduce en un solo lugar para
 * que las pantallas sigan funcionando sin tocarlas, y para que el dia que se
 * unifique el vocabulario haya que cambiar solo esto.
 */
const TIPO_DESDE_BASE: Record<TipoVisitaDB, VisitaItem["tipo"]> = {
  amigos: "amigos",
  temporal: "temporal",
  permanente: "permanente",
  huesped_temporal: "huesped-temporal",
};

const TIPO_HACIA_BASE: Record<VisitaItem["tipo"], TipoVisitaDB> = {
  amigos: "amigos",
  temporal: "temporal",
  permanente: "permanente",
  "huesped-temporal": "huesped_temporal",
};

/*
  `programada` se mostraba como "Pendiente", que suena a "pendiente de que
  alguien la apruebe" cuando lo que dice el dato es que la visita esta prevista
  y todavia no ha entrado nadie. Con la entrada y la salida ya registradas, la
  etiqueta seguia igual y no habia forma de entender que significaba.
*/
const ESTADO_DESDE_BASE: Record<EstadoVisitaDB, string> = {
  programada: "Programada",
  ingresada: "Ingresado",
  finalizada: "Finalizado",
  cancelada: "Cancelado",
};

export const ESTADO_HACIA_BASE: Record<string, EstadoVisitaDB> = {
  Programada: "programada",
  // Se mantiene el nombre viejo por si queda alguna pantalla que lo mande.
  Pendiente: "programada",
  Ingresado: "ingresada",
  Finalizado: "finalizada",
  Cancelado: "cancelada",
  Cancelada: "cancelada",
};

export function tipoHaciaBase(tipo: VisitaItem["tipo"]): TipoVisitaDB {
  return TIPO_HACIA_BASE[tipo];
}


/** Solo la hora, en `HH:mm`, a partir de un timestamp de la base. */
function horaDe(valor: string | null): string | undefined {
  if (!valor) return undefined;
  const d = desdeLaBase(valor);
  return formatTime(d);
}

/**
 * `dd/MM/yyyy` del **día en que ocurrió** una marca de tiempo.
 *
 * Hacía falta porque la tarjeta componía «Ingresó el {fechaDesde} a las
 * {horaIngreso}»: la fecha **prevista** de la visita con la hora **real** de
 * la entrada. Una visita programada para el 22 a la que alguien entra el 28
 * se leía como si hubiera entrado el 22.
 *
 * Va a la hora del edificio, igual que `horaDe`, para que la fecha y la
 * hora de la misma frase hablen del mismo reloj.
 */
function fechaDeMarca(valor: string | null): string | undefined {
  if (!valor) return undefined;
  const d = desdeLaBase(valor);
  return `${String(d.getDate()).padStart(2, "0")}/${String(
    d.getMonth() + 1,
  ).padStart(2, "0")}/${d.getFullYear()}`;
}

/** `yyyy-MM-dd` de la base a `dd/MM/yyyy`, el formato canónico de la app. */
function fechaDe(valor: string | null): string | undefined {
  if (!valor) return undefined;
  const [anio, mes, dia] = valor.split("-");
  return `${dia}/${mes}/${anio}`;
}

/** `dd/MM/yyyy` de la app a `yyyy-MM-dd` para la base. */
export function fechaParaBase(valor?: string): string | null {
  if (!valor) return null;
  const partes = valor.split("/");
  if (partes.length !== 3) return null;
  const [dia, mes, anio] = partes;
  return `${anio}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
}

function mapearInvitado(
  fila: FilaDeInvitado,
  indice: number,
  visita?: FilaDeVisita,
): Invitado {
  const verificacion = Array.isArray(fila.verificacion)
    ? fila.verificacion[0]
    : fila.verificacion;

  /*
    El timeline de seis pasos que el KT da por decidido —"🔗 preregistro
    enviado → 📄 documentación completa → 📝 T&C aceptados → 🛡️ verificación
    pasada → 🟢 TRA/SIRE entrada → 🔴 TRA/SIRE salida"— **no se armaba nunca**:
    esta función no devolvía `timeline`, así que el componente recibía
    `undefined` y pintaba los seis pasos en pendiente para todo el mundo,
    siempre.

    Los seis salen de la base:
      · el preregistro existe porque existe la fila del invitado;
      · la documentación, de `verificacion_documento`;
      · los términos, de la columna que ya los guarda;
      · la verificación, del estado de ese documento;
      · y los dos últimos, de `reporte_tra`.
  */
  const reportes: string[] = (fila.reportes ?? []).map(
    (r) => r.movimiento,
  );

  /*
    Lo que la **funcion** del ministerio dejo escrito, que es otra tabla.

    `reporte_tra` es una anotacion del anfitrion --«esto ya lo hice yo por
    fuera»-- y `reporte_legal` es lo que escribio `reportar-tra` o
    `reportar-sire`, con su estado: `enviado` o `simulado`. El timeline leia
    solo la primera, asi que un reporte simulado y uno de verdad se veian
    **exactamente igual**: un ✅ que se lee como «declarado ante el MinCIT».

    Hoy todo es simulado --el ajuste `tra_envio_real` esta apagado (hasta el
    28/10/2026 era el secreto `TRA_ACTIVO`) y el SIRE no tiene API--
    asi que ese ✅ afirmaba algo que no paso en el 100% de los casos.
  */
  const legales = (fila.legales ?? []) as Array<{
    tipo: string;
    momento: string;
    estado: string;
  }>;
  const simulado = (momento: string) =>
    legales.some((l) => l.momento === momento && l.estado === "simulado") &&
    !legales.some((l) => l.momento === momento && l.estado === "enviado");
  const documentoCargado = Boolean(verificacion);

  /*
    Las fotos del documento, **que nadie cargaba**.

    `ImagenesDelDocumento`, el modal que las enseña y el boton «Ver
    documentacion» estaban escritos desde el principio; el boton se ofrece si
    `invitado.documentos` trae algo y esa propiedad no la rellenaba nadie, asi
    que no aparecia nunca. Es la cadena de tres eslabones rompiendose en el
    ultimo, otra vez: el anfitrion no tenia forma de ver lo que su huesped
    subio. Lo dijo el cliente el 09/10/2026.

    Lo que viaja es la **ruta**, no la imagen: el bucket es privado y la
    pantalla pide una URL firmada al pintarla.
  */
  const documentos = [
    verificacion?.documento_original_path,
    verificacion?.documento_reverso_path,
    verificacion?.documento_tomado_path,
  ].filter((ruta): ruta is string => Boolean(ruta));

  /*
    El paso 🛡️ del timeline es la **verificación de antecedentes**, no la del
    documento: el KT dice que "corre automáticamente en este paso, sin
    intervención del Anfitrión ni visibilidad para el huésped". Se leía del
    documento, que es otra cosa —comparar la foto con la persona—.
  */
  const antecedentes = Array.isArray(fila.antecedentes)
    ? fila.antecedentes[0]
    : fila.antecedentes;
  /*
    Desde el 14/10/2026 la consulta es real y tiene mas de dos estados: con un
    hallazgo, una consulta imposible o una incapacidad declarada, la decide el
    anfitrion. La regla vive en `estadoDeLaVerificacion`.
  */
  const datosDeVerificacion = {
    esMenor: fila.es_menor ?? false,
    resultado: antecedentes?.resultado ?? null,
    incapacidadDeclarada: fila.incapacidad_declarado_por_invitado_id != null,
    revision: fila.revision_anfitrion ?? null,
    revisionMenor: fila.revision_menor ?? null,
  };
  const estadoVerificacion = estadoDeLaVerificacion(datosDeVerificacion);
  const antecedentesAprobados = verificacionSuperada(estadoVerificacion);

  return {
    timeline: {
      /*
        Estaba cableado a `true`: se pintaba en verde para todo el mundo,
        siempre, porque lo que miraba era que existiera la fila del invitado.
        No habia ningun enlace que enviar --`invitado` ni siquiera tenia
        columna de correo-- asi que el primer paso del precheckin mentia.

        Ahora sale de la estancia: el enlace existe cuando el anfitrion lo
        genera, y tiene fecha de caducidad.
      */
      preregistroEnviado: Boolean(visita?.precheckin_expira_en),
      precheckinCerrado: Boolean(visita?.precheckin_completado_en),
      documentacionCompleta: documentoCargado,
      terminosAceptados: fila.terminos_aceptados ?? false,
      // Lo mismo dentro del timeline: la pantalla compara con "anfitrion".
      terminosAprobadoPor: fila.terminos_aprobado_por ? "anfitrion" : null,
      verificacionPasada: antecedentesAprobados,
      verificacionAprobada: antecedentesAprobados,
      // Queda dicho cuando la verificación se hizo sin proveedor: es un dato
      // de la fila, no una bandera de configuración.
      verificacionSimulada: antecedentes?.proveedor === "simulado",
      trasideEntrada:
        reportes.includes("entrada") ||
        legales.some((l) => l.momento === "entrada"),
      trasideSalida:
        reportes.includes("salida") ||
        legales.some((l) => l.momento === "salida"),
      /** Si lo que hay es un ensayo y no una declaracion. */
      trasideEntradaSimulada: simulado("entrada"),
      trasideSalidaSimulada: simulado("salida"),
    },
    traSireReported: reportes.length > 0,
    // Lo que dejó escrito el reporte de esta persona (QA 23/10/2026).
    traEstado: legales.find((l) => l.tipo === "tra" && l.momento === "entrada")?.estado as
      | "enviado"
      | "simulado"
      | "fallido"
      | undefined,
    uuid: fila.id,
    nombre: fila.nombre,
    apellidos: fila.apellidos ?? undefined,
    llego: fila.llego ?? false,
    esMenor: fila.es_menor ?? false,
    tieneTutela: fila.tiene_tutela ?? false,
    /** Las rutas de sus fotos. La pantalla las firma para poder enseñarlas. */
    documentos,
    fotoDePorteria: Boolean(verificacion?.documento_tomado_path),
    /*
      Quien responde por el niño y si trae su permiso. Lo necesita la porteria
      en la puerta: hasta hoy un menor aparecia con una etiqueta «Menor de
      edad» y nada mas, asi que el guardia veia que era un niño pero no con
      quien venia.
    */
    responsableId: fila.responsable_id ?? undefined,
    parentesco: fila.parentesco ?? undefined,
    tieneAutorizacion: Array.isArray(fila.autorizacion)
      ? fila.autorizacion.length > 0
      : fila.autorizacion != null,
    // El archivo, para que el anfitrión lo pueda abrir (QA 23/10/2026).
    autorizacionRutas: (Array.isArray(fila.autorizacion)
      ? fila.autorizacion
      : fila.autorizacion
        ? [fila.autorizacion]
        : []
    )
      .map((a) => a.archivo_path)
      .filter((r): r is string => Boolean(r)),
    terminosExcepcion: fila.terminos_excepcion ?? false,
    reglasAceptadas: fila.reglamento_aceptado_en != null,
    declaracionDeIncapacidad: fila.incapacidad_declaracion ?? undefined,
    verificacion: estadoVerificacion,
    motivoRevision: motivoDeRevision(datosDeVerificacion) ?? undefined,
    revisionNota: fila.revision_anfitrion_nota ?? undefined,
    tieneCuenta: fila.usuario_id != null,
    revisionMenor: fila.revision_menor ?? undefined,
    tieneInforme:
      antecedentes != null &&
      antecedentes.proveedor !== "simulado" &&
      antecedentes.resultado !== "pendiente",
    /*
      `terminos_aprobado_por` es un **uuid**: quién aprobó los términos en
      nombre del huésped. La pantalla lo comparaba con la cadena "anfitrion",
      así que el distintivo de "aprobado manualmente" no aparecía nunca.
      Vacío significa que los aceptó el propio huésped.
    */
    terminosAprobadoPor: fila.terminos_aprobado_por ? "anfitrion" : undefined,
    ciVerificado: verificacion?.estado === "verificado",
    horaIngreso: horaDe(fila.ingreso_en),
    horaSalida: horaDe(fila.salida_en),
    fechaIngreso: fechaDeMarca(fila.ingreso_en),
    fechaSalida: fechaDeMarca(fila.salida_en),
    tipoDocumento: fila.tipo_documento ?? undefined,
    documentoNumero: fila.documento_numero ?? undefined,
    fechaNacimiento: fila.fecha_nacimiento ?? undefined,
    orden: fila.orden ?? indice,
  };
}

/**
 * A quien llama la porteria por esta visita.
 *
 * `telefonoResidente` se rellenaba **solo al crear** la visita y nunca se leia
 * de la base, asi que en cuanto se recargaba la pantalla valia `undefined`: el
 * boton "Llamar / Anunciar" quedaba sin numero y no hacia nada al pulsarlo.
 * La decision vivia en la pantalla, no en el dato.
 *
 * El responsable sale de la propia vivienda, por orden: el anfitrion primario,
 * despues el propietario, y si no, quien la lidere. Se respeta
 * `datos_visibles`: quien pidio no aparecer no aparece, y entonces el boton se
 * oculta en vez de fingir que funciona.
 */
function contactoDeLaVivienda(unidad: FilaDeVisita["unidad"]): {
  nombre?: string;
  telefono?: string;
} {
  const miembros = (unidad?.miembros ?? []).filter(
    (m) => m.activo && m.datos_visibles && m.telefono,
  );
  if (miembros.length === 0) return {};

  const orden = ["propietario", "inquilino_lider", "residente"];
  const elegido =
    miembros.find((m) => m.es_anfitrion_primario) ??
    miembros
      .slice()
      .sort((a, b) => orden.indexOf(a.rol) - orden.indexOf(b.rol))[0];

  return {
    nombre: elegido?.nombre ?? undefined,
    telefono: elegido?.telefono ?? undefined,
  };
}

function mapearVisita(fila: FilaDeVisita): VisitaItem {
  const invitados: Invitado[] = (fila.invitados ?? [])
    .slice()
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
    .map((inv, i) => mapearInvitado(inv, i, fila));

  const vehiculos: Vehiculo[] = (fila.vehiculos ?? []).map((v) => ({
    uuid: v.id,
    placa: v.placa,
    tipo: v.tipo ?? undefined,
    marca: v.marca ?? undefined,
    color: v.color ?? undefined,
    // El nombre y no el id: es lo que la porteria lee en la puerta.
    responsable: v.responsable_invitado_id
      ? invitados.find((i) => i.uuid === v.responsable_invitado_id)?.nombre
      : undefined,
  }));

  return {
    uuid: fila.id,
    // Las pantallas todavía comparan ids numéricos en algunas listas; se deriva
    // uno estable a partir del uuid para no romperlas durante la migración.
    id: idNumericoDesdeUuid(fila.id),
    tipo: TIPO_DESDE_BASE[fila.tipo as TipoVisitaDB],
    estado: ESTADO_DESDE_BASE[fila.estado as EstadoVisitaDB] ?? fila.estado,
    nombre: invitados[0]?.nombre ?? "",
    ci: invitados[0]?.documentoNumero ?? "",
    invitados,
    vehiculos,
    tieneVehiculo: vehiculos.length > 0,
    esEvento: fila.es_evento ?? false,
    nombreEvento: fila.nombre_evento ?? undefined,
    fechaDesde: fechaDe(fila.fecha_desde),
    fechaHasta: fechaDe(fila.fecha_hasta),
    huespedesPrevistos: fila.huespedes_previstos ?? undefined,
    menoresPrevistos: fila.menores_previstos ?? undefined,
    // Lo que pidió M el 23/10/2026: mascota y cantidad de vehículos.
    traeMascota: fila.trae_mascota ?? false,
    vehiculosPrevistos: fila.vehiculos_previstos ?? undefined,
    mascotas: (fila.mascotas ?? []).map((m) => ({ uuid: m.id, tipo: m.tipo, nombre: m.nombre })),
    origen: fila.origen ?? undefined,
    plataforma: fila.plataforma ?? undefined,
    horaEstimadaLlegada: fila.hora_estimada_llegada?.slice(0, 5),
    horaEstimadaSalida: fila.hora_estimada_salida?.slice(0, 5),
    horaIngreso: horaDe(fila.ingreso_en),
    horaSalida: horaDe(fila.salida_en),
    fechaIngreso: fechaDeMarca(fila.ingreso_en),
    fechaSalida: fechaDeMarca(fila.salida_en),
    instruccionDocumento:
      fila.instruccion_documento === "no_verificar"
        ? "no_verificar"
        : "verificar",
    aviso:
      fila.aviso === "notificar_y_anunciar"
        ? "notificar_y_anunciar"
        : "solo_notificar",
    telefonoResidente: contactoDeLaVivienda(fila.unidad).telefono,
    nombreResidente: contactoDeLaVivienda(fila.unidad).nombre,
    torre: fila.unidad?.torre?.numero
      ? `Torre ${fila.unidad.torre.numero}`
      : undefined,
    depto: fila.unidad?.codigo ?? undefined,
    unidadId: fila.unidad?.id ?? undefined,
    paraAdministracion: fila.para_administracion ?? false,
    diasTrabajo: fila.dias_trabajo ?? undefined,
    /*
      Cada entrada del profesional permanente, la más reciente primero. La
      fecha es la que anotó la base --el día del edificio--; las horas, en el
      reloj del dispositivo, como el resto de las marcas de esta pantalla.
    */
    jornadas: [...(fila.jornadas ?? [])]
      .sort((a, b) => b.ingreso_en.localeCompare(a.ingreso_en))
      .map((jornada) => ({
        id: jornada.id,
        fecha: fechaDe(jornada.fecha) ?? "",
        entrada: horaDe(jornada.ingreso_en) ?? "",
        salida: horaDe(jornada.salida_en),
        fueraDeDia: jornada.fuera_de_dia,
      })),
    profesion: fila.profesion ?? undefined,
    anotacionesIngreso: fila.anotaciones_ingreso ?? undefined,
    anotacionesSalida: fila.anotaciones_salida ?? undefined,
    codigoAcceso: fila.codigo_acceso ?? undefined,
    autorizadoPor: fila.autorizada_por_nombre ?? undefined,
    llego: invitados.some((i) => i.llego),
    instruccionesCumplidas: { llamoAnuncie: Boolean(fila.anunciada_en) },
    registradaEnPorteria: fila.registrada_en_porteria ?? false,
    personas: invitados.length,
    fotosIngreso: fila.fotos_ingreso ?? [],
    fotosSalida: fila.fotos_salida ?? [],
  };
}

/** Las listas heredadas comparan por id numérico; se deriva del uuid. */
function idNumericoDesdeUuid(uuid: string): number {
  let hash = 0;
  for (let i = 0; i < uuid.length; i += 1) {
    hash = (hash * 31 + uuid.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

// ---------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------

/**
 * Qué visitas se piden.
 *
 * `condominio` es el edificio entero, y es lo que necesitan la portería y la
 * administración. `unidad` son las de una vivienda: lo que le corresponde a
 * quien entró como propietario, inquilino líder o huésped.
 *
 * Existe por la regla 8, que esta consulta incumplía: pedía **todo lo que RLS
 * permitiera**. Marcela administra el condominio y además es propietaria de la
 * 301, así que al entrar como propietaria seguía viendo las visitas de las demás
 * viviendas --salió recorriendo la pantalla: en la lista de la 301 aparecía una
 * visita de la 205-- y la elección de rol quedaba en nada.
 *
 * RLS sigue siendo el techo: pedir `condominio` sin serlo no devuelve nada
 * ajeno. Lo que cambia es que la aplicación deja de pedirlo.
 */
export type AmbitoVisitas = "condominio" | "unidad";

export async function obtenerVisitas(params: {
  ambito: AmbitoVisitas;
  unidadIds: string[];
}): Promise<VisitaItem[]> {
  let consulta = consultaDeVisitas().is("deleted_at", null);

  if (params.ambito === "unidad") {
    /*
      Sin ninguna unidad no hay nada que pedir. Hace falta decirlo: `in` con una
      lista vacía es sintaxis inválida en PostgREST y responde con un error, no
      con cero filas.
    */
    if (params.unidadIds.length === 0) return [];
    consulta = consulta.in("unidad_id", params.unidadIds);
  }

  const { data, error } = await consulta.order("created_at", {
    ascending: false,
  });

  if (error) throw error;
  const visitas = (data ?? []).map(mapearVisita);

  /*
    Qué estancias esperan la decisión del anfitrión, sin el motivo (16/10/2026).
    La portería no puede leer las consultas de antecedentes, así que sin esto
    leía «Preregistro completo» de una estancia que no lo está.
  */
  const estancias = visitas
    .filter((v) => v.tipo === "huesped-temporal" && v.uuid)
    .map((v) => v.uuid!);
  if (estancias.length > 0) {
    const { data: esperan } = await supabase.rpc("estancias_que_esperan_al_anfitrion", {
      p_visitas: estancias,
    });
    const conjunto = new Set((esperan ?? []) as string[]);
    for (const v of visitas) {
      if (v.uuid && conjunto.has(v.uuid)) v.esperaAlAnfitrion = true;
    }
  }
  return visitas;
}

// ---------------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------------

export interface NuevaVisita {
  condominioId: string;
  unidadId: string | null;
  tipo: TipoVisitaDB;
  estado?: EstadoVisitaDB;
  paraAdministracion?: boolean;
  fechaDesde?: string;
  fechaHasta?: string;
  /**
   * Cuantas personas vienen, **contando al titular**.
   *
   * El formulario lo preguntaba y el numero se tiraba: solo viajaban los
   * `invitados`, una fila por acompañante con nombre. Asi que el huesped podia
   * meter en su preregistro mas gente de la que el anfitrion reservo --lo vio
   * el cliente el 09/10/2026-- porque el unico tope que quedaba era el aforo
   * del alojamiento.
   */
  huespedesPrevistos?: number;
  /** De qué plataforma viene, si es una estancia de huésped (16/10/2026). */
  plataforma?: PlataformaReserva;
  /**
   * Cuantos de ellos dijo el anfitrion que son menores.
   *
   * Es una **expectativa**: quien es menor lo decide su fecha de nacimiento,
   * que pone el huesped. Sin esto se perdia --la ficha del menor no se crea
   * si no tiene nombre-- y el enlace no podia decir que se espera uno.
   */
  menoresPrevistos?: number;
  /** El huésped trae mascota: el preregistro le pide registrarla. */
  traeMascota?: boolean;
  /** Cuántos vehículos vienen; el preregistro no pasa de ahí. */
  vehiculosPrevistos?: number;
  horaEstimadaLlegada?: string;
  horaEstimadaSalida?: string;
  instruccionDocumento?: "verificar" | "no_verificar";
  aviso?: "solo_notificar" | "notificar_y_anunciar";
  esEvento?: boolean;
  nombreEvento?: string;
  /** Días en que viene un profesional permanente: 0 domingo a 6 sábado. */
  diasTrabajo?: number[];
  profesion?: string;
  autorizadaPorNombre?: string;
  anotacionesIngreso?: string;
  invitados: Array<{
    nombre: string;
    /*
      El enum de la base, igual que el tipo del vehiculo de la linea siguiente.
      Era `string` con un `as any` al insertar, asi que se podia mandar la
      etiqueta que se lee en pantalla --«Pasaporte»-- a una columna que solo
      acepta la clave --«pasaporte»--, y Postgres lo rechazaba en ejecucion.
    */
    tipoDocumento?: TipoDocumentoDB;
    documentoNumero?: string;
    esMenor?: boolean;
    correo?: string;
    telefono?: string;
    /**
     * Con quién viene un menor: la posición, en esta misma lista, del adulto
     * que responde por él (hueco 36, 27/10/2026).
     */
    responsableOrden?: number;
    /** Qué es del menor ese adulto. La base lo exige junto con el adulto. */
    parentesco?: "padre" | "madre" | "tutor_legal" | "otro";
  }>;
  vehiculos?: Array<{ placa: string; tipo?: TipoVehiculoDB; marca?: string; color?: string }>;
}

/**
 * Hasta qué día hay un huésped alojado en la vivienda ese día (ISO), o null
 * (10/11/2026): con un huésped dentro, las visitas de amigos las anuncia él.
 */
/** Una visita de amigos o familia ya anunciada que cae en una estancia. */
export interface VisitaDeAmigos {
  visitaId: string;
  /** `yyyy-MM-dd`. */
  fecha: string;
  nombre: string;
}

/**
 * Las visitas de amigos o familia por venir en las noches de una estancia
 * (10/11/2026): al crear o mover una reserva se avisa y se dejan cancelar.
 */
export async function visitasDeAmigosEn(
  unidadId: string,
  desdeIso: string,
  hastaIso: string,
): Promise<VisitaDeAmigos[]> {
  const { data, error } = await supabase.rpc("visitas_de_amigos_en", {
    p_unidad_id: unidadId,
    p_desde: desdeIso,
    p_hasta: hastaIso,
  });
  if (error) throw error;
  return (data ?? []).map((f) => ({ visitaId: f.visita_id, fecha: f.fecha, nombre: f.nombre }));
}

export async function huespedAlojadoHasta(unidadId: string, fechaIso: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("huesped_alojado_hasta", {
    p_unidad_id: unidadId,
    p_fecha: fechaIso,
  });
  if (error) throw error;
  return data ?? null;
}

export async function crearVisita(datos: NuevaVisita): Promise<string> {
  /*
    Una estancia de huesped sin ningun huesped no existe: no hay a quien
    mandarle el enlace, ni quien firme los terminos, ni a quien la porteria le
    mire el documento.

    Esto no esta aqui por rigor. El 02/10/2026 el preregistro fallo con un 409
    en **toda** reserva hecha desde la pantalla, y las seis pruebas que lo
    cubrian estaban en verde porque las seis creaban la visita con
    `invitados: []` --una forma que la pantalla no manda nunca--. Podian montar
    un estado imposible, asi que probaron ese.

    Cerrar la puerta aqui obliga a que las pruebas monten lo que la pantalla
    monta. Es mas barato que recordar hacerlo.
  */
  if (datos.tipo === "huesped_temporal" && !datos.invitados?.length) {
    throw new Error(
      tx("Una estancia de huesped necesita al menos a la persona que reserva."),
    );
  }
  /*
    Y sus dos fechas. `fechaParaBase` convierte en null lo que no viene como
    dd/MM/yyyy, y una estancia sin fechas se guardaba sin error: ni termina ni
    se puede comparar con nada. Lo destapó una prueba del 23/10/2026 que las
    pasó en formato ISO; la pantalla siempre las manda bien.
  */
  if (
    datos.tipo === "huesped_temporal" &&
    (!fechaParaBase(datos.fechaDesde) || !fechaParaBase(datos.fechaHasta))
  ) {
    throw new Error(tx("Una estancia de huesped necesita su llegada y su salida (dd/MM/yyyy)."));
  }

  const { data: visita, error } = await supabase
    .from("visita")
    .insert({
      condominio_id: datos.condominioId,
      unidad_id: datos.unidadId,
      tipo: datos.tipo,
      estado: datos.estado ?? "programada",
      para_administracion: datos.paraAdministracion ?? false,
      fecha_desde: fechaParaBase(datos.fechaDesde),
      fecha_hasta: fechaParaBase(datos.fechaHasta),
      huespedes_previstos: datos.huespedesPrevistos ?? null,
      plataforma: datos.plataforma ?? null,
      menores_previstos: datos.menoresPrevistos ?? null,
      trae_mascota: datos.traeMascota ?? false,
      vehiculos_previstos: datos.vehiculosPrevistos ?? null,
      hora_estimada_llegada: datos.horaEstimadaLlegada || null,
      hora_estimada_salida: datos.horaEstimadaSalida || null,
      instruccion_documento: datos.instruccionDocumento ?? "verificar",
      aviso: datos.aviso ?? "solo_notificar",
      es_evento: datos.esEvento ?? false,
      nombre_evento: datos.nombreEvento || null,
      dias_trabajo: datos.diasTrabajo?.length ? datos.diasTrabajo : null,
      profesion: datos.profesion || null,
      autorizada_por_nombre: datos.autorizadaPorNombre || null,
      anotaciones_ingreso: datos.anotacionesIngreso || null,
    })
    .select("id")
    .single();

  if (error) throw error;

  if (datos.invitados.length > 0) {
    /*
      Si la visita se crea ya **ingresada** —la portería registrando a alguien
      que está entrando por la puerta— sus invitados están entrando con ella.

      Se creaban sin `llego`, y entonces la app se contradecía a sí misma: la
      visita decía "Ingresado" y `llego`, que se deriva de los invitados, decía
      que no había llegado nadie. Además dejaba sin hora de ingreso a cada
      persona, y hacía **imposible el reporte TRA de entrada**, que exige la
      llegada confirmada: justo el caso de un huésped al que la portería
      registra al llegar.

      Quien llega después se marca aparte, con `marcarLlegadaInvitado`.
    */
    const entrando = datos.estado === "ingresada";
    const ahora = haciaLaBase(ahoraEnElEdificio());

    const { data: creados, error: errorInvitados } = await supabase.from("invitado").insert(
      datos.invitados.map((inv, orden) => ({
        visita_id: visita.id,
        orden,
        nombre: inv.nombre,
        tipo_documento: inv.tipoDocumento ?? null,
        documento_numero: inv.documentoNumero || null,
        es_menor: inv.esMenor ?? false,
        correo: inv.correo || null,
        telefono: inv.telefono || null,
        /*
          El primero de la lista es quien reserva, y es el titular.

          Esto faltaba, y rompia el preregistro entero: `guardar_precheckin`
          busca la fila marcada, no encontraba ninguna, e insertaba otra con
          `orden = 0` --posicion que este insert ya habia ocupado-- contra un
          indice unico. El huesped veia «No pudimos guardar tus datos» y detras
          habia un 409.

          La funcion ahora tambien sabe adoptar al primero, para las reservas
          que ya existen. Esto es para que el dato nazca bien.
        */
        es_titular: orden === 0,
        llego: entrando,
        ingreso_en: entrando ? ahora : null,
      })),
    ).select("id, orden");
    if (errorInvitados) {
      /*
        La visita ya estaba creada y las personas no: quedaba una visita sin
        nadie, que en la portería decía «Ingresado» y al marcarle la entrada
        reventaba con «invalid input syntax for type uuid» (T-025,
        21/10/2026). Se retira antes de avisar del fallo. Si ni eso se puede,
        el motivo que se da es el de las personas, que es el que importa.
      */
      await supabase.from("visita").delete().eq("id", visita.id);
      throw errorInvitados;
    }

    /*
      Con quién viene cada menor (hueco 36). Va después del alta porque el
      adulto tiene que existir para apuntarle; `responsable_valido` comprueba
      que sea un adulto de esta misma visita.
    */
    const idDe = new Map((creados ?? []).map((c) => [c.orden, c.id]));
    for (const [orden, inv] of datos.invitados.entries()) {
      const responsable =
        inv.responsableOrden === undefined ? undefined : idDe.get(inv.responsableOrden);
      if (!inv.esMenor || !responsable || !inv.parentesco) continue;
      const { error: errorResponsable } = await supabase
        .from("invitado")
        .update({ responsable_id: responsable, parentesco: inv.parentesco })
        .eq("id", idDe.get(orden)!);
      if (errorResponsable) {
        // Como con las personas: no se deja una visita a medias.
        await supabase.from("visita").delete().eq("id", visita.id);
        throw errorResponsable;
      }
    }
  }

  if (datos.vehiculos?.length) {
    const { error: errorVehiculos } = await supabase
      .from("vehiculo_visita")
      .insert(
        datos.vehiculos.map((v) => ({
          visita_id: visita.id,
          placa: v.placa,
          tipo: v.tipo ?? null,
          marca: v.marca ?? null,
          color: v.color ?? null,
        })),
      );
    if (errorVehiculos) throw errorVehiculos;
  }

  return visita.id;
}

export async function actualizarEstadoVisita(
  visitaUuid: string,
  estado: EstadoVisitaDB,
) {
  const { error } = await supabase
    .from("visita")
    .update({ estado })
    .eq("id", visitaUuid);
  if (error) throw error;
}

/** Borrado lógico: el historial de porteria no se pierde. */
export async function eliminarVisita(visitaUuid: string) {
  const { error } = await supabase
    .from("visita")
    .update({ deleted_at: haciaLaBase(ahoraEnElEdificio()) })
    .eq("id", visitaUuid);
  if (error) throw error;
}

export async function actualizarVisita(
  visitaUuid: string,
  patch: {
    anotacionesIngreso?: string;
    anotacionesSalida?: string;
    estado?: EstadoVisitaDB;
    autorizadaPorNombre?: string;
    fotosIngreso?: string[];
    fotosSalida?: string[];
    /**
     * Cuantas personas vienen y cuantas son menores.
     *
     * Se puede corregir despues de reservar: si al final viene menos gente,
     * **lo cambia el anfitrion** y el enlace del huesped se actualiza solo.
     * Lo decidio el cliente el 09/10/2026, frente a dejar que el huesped
     * dijera «al final venimos menos»: no deberia poder cambiar lo que otro
     * reservo.
     */
    huespedesPrevistos?: number;
    menoresPrevistos?: number;
    traeMascota?: boolean;
    /** `null` quita el tope de vehículos. */
    vehiculosPrevistos?: number | null;
    /** Los días en que viene un profesional permanente: 0 domingo a 6 sábado. */
    diasTrabajo?: number[];
  },
) {
  const { error } = await supabase
    .from("visita")
    .update({
      anotaciones_ingreso: patch.anotacionesIngreso,
      anotaciones_salida: patch.anotacionesSalida,
      estado: patch.estado,
      autorizada_por_nombre: patch.autorizadaPorNombre,
      fotos_ingreso: patch.fotosIngreso,
      fotos_salida: patch.fotosSalida,
      huespedes_previstos: patch.huespedesPrevistos,
      menores_previstos: patch.menoresPrevistos,
      trae_mascota: patch.traeMascota,
      vehiculos_previstos: patch.vehiculosPrevistos,
      dias_trabajo: patch.diasTrabajo,
    })
    .eq("id", visitaUuid);
  if (error) throw error;
}

/** Datos de un invitado que el anfitrion puede corregir antes del ingreso. */
export async function actualizarInvitado(
  invitadoUuid: string,
  patch: {
    nombre?: string;
    documentoNumero?: string;
    tipoDocumento?: TipoDocumentoDB;
    esMenor?: boolean;
  },
) {
  const { error } = await supabase
    .from("invitado")
    .update({
      nombre: patch.nombre,
      documento_numero: patch.documentoNumero,
      tipo_documento: patch.tipoDocumento,
      es_menor: patch.esMenor,
    })
    .eq("id", invitadoUuid);
  if (error) throw error;
}

/**
 * Sube una foto de porteria al bucket privado `visitas`.
 * La ruta empieza por el uuid de la visita: de ahi derivan las politicas de
 * Storage quien puede verla, que son los mismos que pueden ver la visita.
 */
export async function subirFotoVisita(
  visitaUuid: string,
  archivo: ArrayBuffer,
  momento: "ingreso" | "salida",
): Promise<string> {
  const nombre = `${visitaUuid}/${momento}-${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from("visitas")
    .upload(nombre, archivo, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return nombre;
}

/**
 * Adjunta a una visita las fotos que acaba de elegir el guardia.
 *
 * Es la funcion que faltaba. `subirFotoVisita` y `urlFotoVisita` estaban
 * escritas desde el primer dia y **no las llamaba nadie**: la pantalla metia en
 * `fotos_ingreso` la URI que devuelve el selector de imagenes, que en web es un
 * `blob:` de la pestaña actual. Al recargar apuntaba a nada
 * --`net::ERR_FILE_NOT_FOUND` en la consola-- y la foto de un ingreso, que es
 * prueba de lo que paso en la porteria, se perdia entera.
 *
 * Aqui las fotos suben al bucket privado y en la fila queda la **ruta**, que es
 * lo unico que sobrevive a cerrar la aplicacion.
 */
export async function adjuntarFotosVisita(
  visitaUuid: string,
  uris: string[],
  momento: "ingreso" | "salida",
): Promise<string[]> {
  const rutas: string[] = [];
  for (const uri of uris) {
    // El selector devuelve una URI local --`blob:` en web, `file:` en el
    // telefono--; las dos se leen igual con `fetch`.
    const respuesta = await fetch(uri);
    // Los bytes, no el blob: en Android el blob llega a Storage como
    // «text/plain» y la foto no se guardaba (Para Claude 146 y 149, 29/10/2026).
    const archivo = await respuesta.arrayBuffer();
    rutas.push(await subirFotoVisita(visitaUuid, archivo, momento));
  }
  if (rutas.length === 0) return [];

  // Se relee antes de escribir: si dos guardias adjuntan a la vez, el segundo
  // no puede pisar lo del primero con la lista que tenia su pantalla.
  const { data: actual, error: errorLectura } = await supabase
    .from("visita")
    .select("fotos_ingreso, fotos_salida")
    .eq("id", visitaUuid)
    .single();
  if (errorLectura) throw errorLectura;

  const esIngreso = momento === "ingreso";
  const previas = (esIngreso ? actual.fotos_ingreso : actual.fotos_salida) ?? [];
  const todas = [...previas, ...rutas];

  // Las dos ramas se escriben por separado: una clave calculada deja el tipo
  // generado en `never` y el `update` no compila.
  const { error } = await supabase
    .from("visita")
    .update(esIngreso ? { fotos_ingreso: todas } : { fotos_salida: todas })
    .eq("id", visitaUuid);
  if (error) throw error;

  return todas;
}

/** URL temporal para mostrar una foto privada (dura `archivo_enlace_segundos`). */
export async function urlFotoVisita(ruta: string, segundos?: number) {
  const { data, error } = await supabase.storage
    .from("visitas")
    .createSignedUrl(ruta, segundos ?? (await segundosDeEnlace()));
  if (error) throw error;
  return data.signedUrl;
}

/** El guardia llamó al residente y anunció la visita. Queda con actor y hora. */
export async function registrarAnuncio(visitaUuid: string, anunciada: boolean) {
  const { data: sesion } = await supabase.auth.getSession();
  const { error } = await supabase
    .from("visita")
    .update({
      anunciada_en: anunciada ? haciaLaBase(ahoraEnElEdificio()) : null,
      anunciada_por: anunciada ? (sesion.session?.user.id ?? null) : null,
    })
    .eq("id", visitaUuid);
  if (error) throw error;
}

// --- Invitados: todo por uuid, nunca por posición en el array ---------------

export async function marcarLlegadaInvitado(
  invitadoUuid: string,
  llego: boolean,
) {
  const { error } = await supabase
    .from("invitado")
    .update({
      llego,
      ingreso_en: llego ? haciaLaBase(ahoraEnElEdificio()) : null,
      // Nadie sale de donde no entró: quitar la entrada quita la salida.
      ...(llego ? {} : { salida_en: null }),
    })
    .eq("id", invitadoUuid);
  if (error) throw error;
}

export async function registrarHoraInvitado(
  invitadoUuid: string,
  momento: "ingreso" | "salida",
  hora: string,
) {
  // La app maneja `HH:mm`; la base guarda el instante completo.
  let valor: string | null = null;
  if (hora) {
    const [h, m] = hora.split(":").map(Number);
    const d = ahoraEnElEdificio();
    d.setHours(h ?? 0, m ?? 0, 0, 0);
    valor = haciaLaBase(d);
  }

  const cambios =
    momento === "ingreso"
      ? { ingreso_en: valor, llego: Boolean(valor) }
      : { salida_en: valor };

  const { error } = await supabase
    .from("invitado")
    .update(cambios)
    .eq("id", invitadoUuid);
  if (error) throw error;
}

/**
 * Registra el reporte TRA/SIRE de un huésped.
 *
 * El KT es explícito en dos cosas que la base impone y esta función no
 * repite: solo se puede reportar la entrada **cuando la portería ha
 * confirmado el ingreso físico** —nunca antes, nunca automático— y hace falta
 * un RNT vigente al que referenciar el reporte.
 *
 * No envía nada a ninguna autoridad: no hay integración con TRA ni con SIRE, y
 * fingir que el reporte salió sería peor que no tenerlo. Se registra que el
 * anfitrión lo hizo, y el radicado se completa cuando lo haya.
 */
export async function reportarTraSire(params: {
  invitadoUuid: string;
  movimiento: "entrada" | "salida";
  observaciones?: string;
}): Promise<void> {
  const { error } = await supabase.from("reporte_tra").insert({
    invitado_id: params.invitadoUuid,
    movimiento: params.movimiento,
    observaciones: params.observaciones || null,
    // `rnt` lo pone la base desde el registro vigente del alojamiento: quien
    // reporta no lo teclea, y así no puede referenciar uno que no es.
    rnt: "",
  });
  if (error) throw error;
}

/**
 * Acepta los términos y condiciones de un huésped.
 *
 * Las columnas existían —`terminos_aceptados`, `terminos_excepcion`,
 * `terminos_aprobado_por`— y **nadie las escribía**: el "soporte en código"
 * que el KT da por hecho era leerlas. La excepción la marca el anfitrión,
 * que asume la responsabilidad legal, y por eso queda escrito quién fue.
 */
export async function aceptarTerminosHuesped(params: {
  invitadoUuid: string;
  porExcepcion?: boolean;
}): Promise<void> {
  const { error } = await supabase.rpc("aceptar_terminos_huesped", {
    p_invitado_id: params.invitadoUuid,
    p_excepcion: params.porExcepcion ?? false,
  });
  if (error) throw error;
}

/**
 * La decisión del anfitrión cuando la verificación requiere revisión manual.
 *
 * Sustituye a «Aprobar / Aprobar con hallazgos», que escribían una
 * verificación `simulado` encima de nada (14/10/2026). Ahora la consulta es
 * real y corre sola; lo que el anfitrión hace es decidir cuando hay un
 * hallazgo, una consulta imposible o una incapacidad declarada. Queda anotado
 * quién y cuándo. Rechazar pide el motivo.
 */
export async function resolverRevisionManual(params: {
  invitadoUuid: string;
  aprobar: boolean;
  nota?: string;
}): Promise<void> {
  const { error } = await supabase.rpc("resolver_revision_manual", {
    p_invitado_id: params.invitadoUuid,
    p_aprobar: params.aprobar,
    p_nota: params.nota?.trim() || undefined,
  });
  if (error) throw error;
}

/**
 * El enlace (cinco minutos) al informe de antecedentes en PDF, con la marca
 * «no compartir con el huésped». Solo para el anfitrión.
 */
export async function abrirInformeAntecedentes(invitadoUuid: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke("reporte-antecedentes", {
    body: { invitadoId: invitadoUuid },
  });
  if (error) {
    // El cuerpo es donde la función dice por qué; `invoke` lo tira si no es 2xx.
    throw new Error((await motivoDeLaFuncion(error)) ?? tx("No se pudo abrir el informe"));
  }
  const enlace = (data as { enlace?: string } | null)?.enlace;
  if (!enlace) throw new Error(tx("No se pudo abrir el informe"));
  return enlace;
}

/**
 * Vuelve a consultar los antecedentes de un huésped cuya consulta no se pudo
 * hacer (fuentes caídas, Tus Datos sin responder).
 *
 * No cobra otra verificación: la función reutiliza la fila que ya se descontó
 * y solo lanza la consulta de nuevo. Si la consulta está apagada, o el huésped
 * no se puede consultar (sin documento, tipo no aceptado), la función dice por
 * qué y aquí se lanza con ese motivo, para que el anfitrión lo lea.
 */
export interface ResultadoDeReintento {
  /** aprobada, rechazada (con hallazgos), pendiente (sigue en curso) o error_proveedor. */
  estado: string;
  motivo?: string | null;
}

export async function reintentarVerificacion(invitadoUuid: string): Promise<ResultadoDeReintento> {
  const { data, error } = await supabase.functions.invoke("verificar-antecedentes", {
    body: { invitadoId: invitadoUuid },
  });
  if (error) {
    throw new Error((await motivoDeLaFuncion(error)) ?? tx("No se pudo volver a consultar"));
  }
  const respuesta = data as { consultado?: boolean; estado?: string; motivo?: string | null } | null;
  if (respuesta && respuesta.consultado === false && respuesta.motivo) {
    throw new Error(respuesta.motivo);
  }
  return { estado: respuesta?.estado ?? "pendiente", motivo: respuesta?.motivo ?? null };
}

/** Compra un paquete de verificaciones para la vivienda. */
export async function comprarPaqueteVerificaciones(params: {
  unidadId: string;
  cantidad: number;
  /**
   * Referencia del pago que origina el paquete.
   *
   * El cobro ocurre **fuera de la aplicacion** --como la suscripcion, y
   * mientras no haya pasarela, simulado--, asi que esto es lo unico que
   * permite casar la fila con el pago. Hoy ninguna pantalla lo envia porque no
   * hay de donde sacarlo; cuando haya pasarela, entra por aqui.
   *
   * La funcion de la base lo aceptaba desde el primer dia y lo tiraba: ni la
   * tabla tenia la columna ni esta funcion lo mandaba.
   */
  referencia?: string;
}): Promise<void> {
  const { error } = await supabase.rpc("comprar_paquete_verificaciones", {
    p_unidad_id: params.unidadId,
    p_cantidad: params.cantidad,
    p_referencia: params.referencia ?? undefined,
  });
  if (error) throw error;
}

/** Lo que le queda a una vivienda de TRA o de SIRE (01/12/2026). */
export interface CupoDeReporte {
  tipo: "tra" | "sire";
  incluidos: number;
  usados: number;
  /** Los extra que quedan sin usar; no vencen. */
  extras: number;
  paquete: number;
  precio: number | null;
  moneda: string | null;
}

export async function obtenerCuposDeReporte(unidadId: string): Promise<CupoDeReporte[]> {
  const { data, error } = await supabase.rpc("mis_cupos_de_reporte", { p_unidad_id: unidadId });
  if (error) throw error;
  return (data ?? []).map((c) => ({
    tipo: c.tipo,
    incluidos: c.incluidos,
    usados: c.usados,
    extras: Math.max(0, c.extras - c.extras_usados),
    paquete: c.paquete,
    precio: c.precio === null ? null : Number(c.precio),
    moneda: c.moneda?.trim() ?? null,
  }));
}

/** Compra un paquete extra de TRA o de SIRE. Cuántos trae lo dice la base. */
export async function comprarPaqueteDeReportes(
  unidadId: string,
  tipo: CupoDeReporte["tipo"],
): Promise<void> {
  const { error } = await supabase.rpc("comprar_paquete_de_reportes", {
    p_unidad_id: unidadId,
    p_tipo: tipo,
  });
  if (error) throw error;
}

/** El horario de check-in que rige hoy en una vivienda, `HH:mm` o nulo. */
export interface HorarioCheckin {
  desde: string | null;
  hasta: string | null;
}

/**
 * El horario de check-in de una vivienda, para avisar a la portería.
 *
 * Es el del anfitrión, recortado al límite que ponga el edificio (decidido
 * con el cliente el 13/10/2026). Hasta entonces aquí se leía **solo el del
 * edificio**, así que lo que el anfitrión configuraba en «Huéspedes
 * Temporales» no llegaba a la portería.
 *
 * La regla vive en la base, en `horario_de_entrada`, una sola vez: la misma
 * que lee el huésped en «Mi alojamiento».
 */
export async function horarioDeCheckin(
  unidadId: string,
): Promise<HorarioCheckin> {
  if (!unidadId) return { desde: null, hasta: null };

  const { data, error } = await supabase
    .rpc("horario_de_entrada", { p_unidad_id: unidadId })
    .maybeSingle();

  if (error) throw error;

  return {
    desde: data?.checkin_desde ?? null,
    hasta: data?.checkin_hasta ?? null,
  };
}

/**
 * Los dias que una vivienda ya tiene reservados.
 *
 * Para que el calendario del alta los pueda tachar. La base **rechaza** una
 * estancia que se solape con otra --`visita_sin_estancias_solapadas`-- y
 * dejar elegir unos dias para despues decir que no se puede es hacer teclear
 * para nada: el cliente creo una reserva encima de otra el 09/10/2026 y se
 * entero al guardar.
 *
 * El ultimo dia **no cuenta como ocupado**: quien sale el 17 libera esa noche,
 * y el siguiente puede entrar el 17. Es el mismo rango medio abierto que usa
 * la restriccion, y tienen que coincidir: si el calendario tachara un dia que
 * la base admite, se estaria prohibiendo de mas desde la pantalla.
 */
export async function diasOcupados(unidadId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("visita")
    .select("fecha_desde, fecha_hasta")
    .eq("unidad_id", unidadId)
    .eq("tipo", "huesped_temporal")
    .neq("estado", "cancelada")
    .is("deleted_at", null)
    .not("fecha_desde", "is", null)
    .not("fecha_hasta", "is", null);

  if (error) throw error;

  const dias = new Set<string>();
  for (const fila of data ?? []) {
    if (!fila.fecha_desde || !fila.fecha_hasta) continue;
    /*
      Se recorre partiendo la cadena, sin construir un `Date` con ella:
      `new Date("2026-10-16")` se lee como UTC y al oeste de Greenwich cae en
      el dia anterior. Se usa un `Date` en hora local, que si suma dias bien.
    */
    const [a, m, d] = fila.fecha_desde.slice(0, 10).split("-").map(Number);
    const fin = fila.fecha_hasta.slice(0, 10);
    const dos = (n: number) => String(n).padStart(2, "0");

    for (const cursor = new Date(a, m - 1, d); ; cursor.setDate(cursor.getDate() + 1)) {
      const iso = `${cursor.getFullYear()}-${dos(cursor.getMonth() + 1)}-${dos(
        cursor.getDate(),
      )}`;
      if (iso >= fin) break;
      dias.add(iso);
    }
  }
  return dias;
}

/**
 * El anfitrión extiende o acorta la estancia (14/10/2026). La base mueve
 * también la membresía del huésped, así que sus privilegios de corta o larga
 * estancia cambian solos. Con alguien dentro solo se mueve la salida.
 */
export async function cambiarFechasDeEstancia(params: {
  visitaUuid: string;
  desde: string;
  hasta: string;
}): Promise<void> {
  const { error } = await supabase.rpc("cambiar_fechas_de_estancia", {
    p_visita_id: params.visitaUuid,
    p_desde: params.desde,
    p_hasta: params.hasta,
  });
  if (error) throw error;
}

/**
 * El anfitrión termina la estancia antes de su fecha (23/10/2026). Si no, la
 * estancia termina sola en su día de salida: salir un rato no la cierra.
 */
export async function terminarEstancia(visitaUuid: string): Promise<void> {
  const { error } = await supabase.rpc("terminar_estancia", { p_visita_id: visitaUuid });
  if (error) throw error;
}

/** Quita a alguien que no es el titular y todavía no ha entrado. */
export async function quitarPersonaDeEstancia(invitadoUuid: string): Promise<void> {
  const { error } = await supabase.rpc("quitar_persona_de_estancia", {
    p_invitado_id: invitadoUuid,
  });
  if (error) throw error;
}

/** Una placa más en la estancia, con quien responde por ella. */
export async function agregarVehiculoDeEstancia(params: {
  visitaUuid: string;
  placa: string;
  tipo?: string;
  responsableUuid?: string;
}): Promise<void> {
  const { error } = await supabase.rpc("agregar_vehiculo_de_estancia", {
    p_visita_id: params.visitaUuid,
    p_placa: params.placa,
    p_tipo: params.tipo || undefined,
    p_responsable_id: params.responsableUuid || undefined,
  });
  if (error) throw error;
}

/**
 * La clave de la puerta de UNA reserva (16/10/2026). La base solo la da al
 * anfitrión y al huésped de esa reserva dentro de sus fechas; a los demás,
 * nula.
 */
export async function obtenerClavePuertaEstancia(visitaId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("clave_puerta_estancia", {
    p_visita_id: visitaId,
  });
  if (error) throw error;
  return typeof data === "string" && data ? data : null;
}

/** El anfitrión la pone; vacía, la reserva vuelve a usar la de la vivienda. */
export async function guardarClavePuertaEstancia(visitaId: string, clave: string): Promise<void> {
  const { error } = await supabase.rpc("guardar_clave_puerta_estancia", {
    p_visita_id: visitaId,
    p_clave: clave.trim(),
  });
  if (error) throw error;
}

/** Una cosa que pasó en la vivienda mientras duró una estancia. */
export interface MomentoDeLaEstancia {
  momento: string;
  tipo: "entrada" | "salida" | "visita" | "correspondencia" | "zona" | "pqrs";
  titulo: string;
  detalle: string | null;
}

/**
 * Todo lo que pasó en la vivienda durante una estancia de huésped
 * (16/10/2026): entradas, visitas, domicilios, zonas y PQRS. Lo arma la base,
 * que es la que sabe quién puede verlo.
 */
export async function obtenerHistorialDeLaEstancia(
  visitaId: string,
): Promise<MomentoDeLaEstancia[]> {
  const { data, error } = await supabase.rpc("historial_de_la_estancia", {
    p_visita_id: visitaId,
  });
  if (error) throw error;
  return (data ?? []) as MomentoDeLaEstancia[];
}
