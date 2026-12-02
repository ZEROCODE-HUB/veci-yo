import { tx } from "@/shared/idioma";
import { supabase } from "@/shared/services/supabase";
import type { Columnas } from "@/shared/types";
import { desdeLaBase, formatDate } from "@/shared/utils";
import type { Database } from "@/shared/types/database.types";

type RolUnidadDB = Database["public"]["Enums"]["rol_unidad"];

/**
 * Quién vive en una vivienda.
 *
 * La pantalla de Configuración mostraba **tres personas inventadas** —"Alberto
 * Manual", con la errata, y dos más con cédulas ficticias— escritas a mano en
 * `src/stores/propietario-store.ts`. En el condominio de prueba la 301 tiene
 * una sola residente, y la pantalla de Invitar sí lo decía bien.
 *
 * Sobre ese mismo store operaban también el anfitrión primario, el
 * administrador primario y la declaración de residencia del propietario. Todo
 * se perdía al recargar, y `es_residente` decide de verdad qué anuncios y qué
 * grupos de chat le llegan a cada quien.
 */

/** La app habla con etiquetas; la base con enums. */
const HACIA_ETIQUETA: Record<RolUnidadDB, string> = {
  propietario: "Propietario",
  inquilino_lider: "Inquilino Lider",
  residente: "Residente",
  // Ya no hay corresidentes (17/11/2026): eran residentes. Y el
  // coadministrador de la vivienda se llama «Anfitrión».
  corresidente: "Residente",
  coadministrador: "Anfitrión",
  huesped_temporal: "Huesped Temporal",
};

export interface ResidenteDeUnidad {
  /** El id de la membresía, que es lo que las acciones necesitan. */
  id: string;
  usuarioId: string | null;
  nombre: string;
  rol: string;
  /** Documento de identidad; vacío si la persona no lo tiene cargado. */
  ci: string;
  /** Fecha de alta en la vivienda, `dd/MM/yyyy`. */
  fecha: string;
  /**
   * La ventana de la estancia, `yyyy-MM-dd`, para los roles temporales.
   * Vacia en los permanentes: un propietario no caduca.
   */
  vigenteDesde: string | null;
  vigenteHasta: string | null;
  telefono: string;
  esAnfitrionPrimario: boolean;
  esAdministradorPrimario: boolean;
  esResidente: boolean;
  esMenor: boolean;
  datosVisibles: boolean;
  /** El contacto de emergencia que se dio al registrar a la persona. */
  contactoNombre: string;
  contactoCodigo: string;
  contactoTelefono: string;
  contactableChat: boolean;
  contactableWhatsapp: boolean;
  /**
   * Solo para huespedes: si el anfitrion lo habilito a registrar visitas,
   * cuando la vivienda esta en «aprobar huesped por huesped» (15/10/2026).
   */
  puedeRegistrarVisitas: boolean;
  /** El rol tal como está en la base (`inquilino_lider`…), para decidir qué se ofrece. */
  rolBase: RolUnidadDB;
  /** Solo del inquilino líder: el propietario le dio la renta corta (18/11/2026). */
  puedeRentaCorta: boolean;
  /** Privilegios de esta persona sobre lo que su rol permite (18/11/2026). */
  registraVisitas: boolean;
  reservaZonas: boolean;
}

/*
  El perfil se lee aparte y no como relación anidada.
  `membresia_unidad.usuario_id` referencia `auth.users`, no `public.perfil`, así
  que PostgREST no sabe unirlas: `perfil:usuario_id (...)` devuelve PGRST200,
  "no matches were found". Lo cazó el barrido de consultas de la app en la
  primera corrida.
*/
/*
  El contacto de emergencia estaba en la tabla y no se pedia, asi que el
  formulario de editar a un residente lo mostraba en blanco --tres campos que la
  persona si habia rellenado al darse de alta--. Punto 49 de `REVISAR-A-OJO.md`.
*/
const SELECT_RESIDENTE = `
  id, usuario_id, nombre, rol, telefono, created_at,
  es_anfitrion_primario, es_admin_primario, es_residente, es_menor,
  datos_visibles, contactable_chat, contactable_whatsapp,
  puede_registrar_visitas, puede_renta_corta, persona_registra_visitas, persona_reserva_zonas,
  vigente_desde, vigente_hasta,
  contacto_emergencia_nombre, contacto_emergencia_codigo,
  contacto_emergencia_telefono, documento
` as const;

export async function obtenerResidentes(
  unidadId: string,
): Promise<ResidenteDeUnidad[]> {
  if (!unidadId) return [];

  const { data, error } = await supabase
    .from("membresia_unidad")
    .select(SELECT_RESIDENTE)
    .eq("unidad_id", unidadId)
    .eq("activo", true)
    .order("created_at");

  if (error) throw error;

  const conCuenta = (data ?? [])
    .map((fila) => fila.usuario_id)
    .filter((id): id is string => Boolean(id));

  /* Las cinco columnas que pide el `select` de abajo, sin mas. */
  const perfiles = new Map<
    string,
    Columnas<
      "perfil",
      "id" | "nombre" | "apellido" | "identificacion" | "telefono"
    >
  >();
  if (conCuenta.length > 0) {
    const { data: filas, error: errorPerfil } = await supabase
      .from("perfil")
      .select("id, nombre, apellido, identificacion, telefono")
      .in("id", conCuenta);
    if (errorPerfil) throw errorPerfil;
    for (const fila of filas ?? []) perfiles.set(fila.id, fila);
  }

  return (data ?? []).map((fila) => {
    const perfil = fila.usuario_id ? (perfiles.get(fila.usuario_id) ?? null) : null;
    // `membresia_unidad.nombre` es el nombre con que se registró a alguien que
    // todavía no tiene cuenta —un menor, una invitación sin aceptar—. Cuando
    // hay perfil, manda el perfil: es como esa persona se llama a sí misma.
    const delPerfil = [perfil?.nombre, perfil?.apellido]
      .filter(Boolean)
      .join(" ")
      .trim();

    return {
      id: fila.id,
      usuarioId: fila.usuario_id,
      nombre: delPerfil || fila.nombre || "Sin nombre",
      rol: HACIA_ETIQUETA[fila.rol as RolUnidadDB] ?? fila.rol,
      // Quien vive aquí sin la app lleva el documento en su membresía (17/11/2026).
      ci: perfil?.identificacion ?? fila.documento ?? "",
      fecha: fila.created_at ? formatDate(desdeLaBase(fila.created_at)) : "",
      vigenteDesde: fila.vigente_desde ?? null,
      vigenteHasta: fila.vigente_hasta ?? null,
      telefono: perfil?.telefono ?? fila.telefono ?? "",
      esAnfitrionPrimario: Boolean(fila.es_anfitrion_primario),
      esAdministradorPrimario: Boolean(fila.es_admin_primario),
      esResidente: Boolean(fila.es_residente),
      esMenor: Boolean(fila.es_menor),
      datosVisibles: Boolean(fila.datos_visibles),
      contactableChat: Boolean(fila.contactable_chat),
      contactableWhatsapp: Boolean(fila.contactable_whatsapp),
      puedeRegistrarVisitas: Boolean(fila.puede_registrar_visitas),
      rolBase: fila.rol as RolUnidadDB,
      puedeRentaCorta: Boolean(fila.puede_renta_corta),
      registraVisitas: fila.persona_registra_visitas !== false,
      reservaZonas: fila.persona_reserva_zonas !== false,
      contactoNombre: fila.contacto_emergencia_nombre ?? "",
      contactoCodigo: fila.contacto_emergencia_codigo ?? "",
      contactoTelefono: fila.contacto_emergencia_telefono ?? "",
    };
  });
}

/**
 * Designa al anfitrión o al administrador primario.
 *
 * No es un `update` porque el índice único no admite dos a la vez: hay que
 * apagar al anterior en la misma operación, y eso lo hace la base.
 */
export async function designarPrimario(
  membresiaId: string,
  cual: "anfitrion" | "administrador",
): Promise<void> {
  const { error } = await supabase.rpc("designar_primario", {
    p_membresia_id: membresiaId,
    p_cual: cual,
  });
  if (error) throw error;
}

/**
 * Quita la marca de anfitrión primario (29/10/2026). Solo cuando la renta
 * corta no está en marcha: la base lo comprueba.
 */
export async function quitarAnfitrionPrimario(membresiaId: string): Promise<void> {
  const { error } = await supabase.rpc("quitar_anfitrion_primario", { p_membresia_id: membresiaId });
  if (error) throw error;
}

/** Si la vivienda se alquila por noches ahora (renta corta activa y sin baja). */
export async function rentaCortaEnMarcha(unidadId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("renta_corta_en_marcha", { p_unidad_id: unidadId });
  if (error) throw error;
  return Boolean(data);
}

/**
 * Si la vivienda se alquila por noches: renta corta en marcha o reservas de
 * huéspedes pendientes. Mientras tanto nadie puede ser residente (D-70).
 */
export async function viviendaEnAlquiler(unidadId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("vivienda_en_alquiler", { p_unidad_id: unidadId });
  if (error) throw error;
  return Boolean(data);
}

/**
 * Si la vivienda tiene un inquilino líder activo que no sea esta persona
 * (17/11/2026). Mientras lo haya, el propietario no puede volver a ser
 * residente: la base lo impide (`propietario_no_reside_mientras_haya_inquilino_lider`)
 * y la pantalla, con esto, le explica por qué en vez de ofrecerle el
 * interruptor. Se pregunta por el rol de la base, no por la etiqueta.
 */
export async function hayInquilinoLiderActivo(
  unidadId: string,
  salvoUsuarioId: string,
): Promise<boolean> {
  if (!unidadId) return false;
  let consulta = supabase
    .from("membresia_unidad")
    .select("id", { count: "exact", head: true })
    .eq("unidad_id", unidadId)
    .eq("rol", "inquilino_lider")
    .eq("activo", true);
  // Quien es a la vez propietario e inquilino líder no se bloquea a sí mismo.
  if (salvoUsuarioId) {
    consulta = consulta.or(`usuario_id.is.null,usuario_id.neq.${salvoUsuarioId}`);
  }
  const { count, error } = await consulta;
  if (error) throw error;
  return (count ?? 0) > 0;
}

/**
 * El propietario declara si vive o no en su vivienda.
 *
 * Vivía en un mapa `correo -> boolean` en memoria, lo que además usaba el
 * correo como clave. Ahora es `es_residente`, que es lo que la base ya miraba
 * para decidir qué anuncios y qué grupos le llegan.
 */
export async function declararseResidente(
  unidadId: string,
  valor: boolean,
): Promise<void> {
  const { error } = await supabase.rpc("declararse_residente", {
    p_unidad_id: unidadId,
    p_valor: valor,
  });
  if (error) throw error;
}

/**
 * El anfitrion habilita (o no) a un huesped para registrar visitas, cuando la
 * vivienda esta en «aprobar huesped por huesped» (15/10/2026). El huesped no
 * se lo puede dar a si mismo: lo impide la base.
 */
export async function cambiarPermisoDeVisitas(
  membresiaId: string,
  permitir: boolean,
): Promise<void> {
  const { data, error } = await supabase
    .from("membresia_unidad")
    .update({ puede_registrar_visitas: permitir })
    .eq("id", membresiaId)
    .select("id");
  if (error) throw error;
  if (!data?.length) {
    throw new Error(tx("No tienes permiso para cambiar eso de esta persona."));
  }
}

/** Lo que cada quien comparte con los demás de su vivienda. */
export async function cambiarVisibilidad(
  membresiaId: string,
  cambios: {
    datosVisibles?: boolean;
    contactableChat?: boolean;
    contactableWhatsapp?: boolean;
  },
): Promise<void> {
  const { data, error } = await supabase
    .from("membresia_unidad")
    .update({
      datos_visibles: cambios.datosVisibles,
      contactable_chat: cambios.contactableChat,
      contactable_whatsapp: cambios.contactableWhatsapp,
    })
    .eq("id", membresiaId)
    .select("id");
  if (error) throw error;
  if (!data?.length) {
    throw new Error(tx("No tienes permiso para cambiar lo que se ve de esa persona."));
  }
}

/**
 * Da de baja a alguien de la vivienda.
 *
 * Se desactiva, no se borra: las visitas que registró, la correspondencia que
 * recibió y los mensajes que escribió siguen apuntando a esa membresía. Al
 * propietario no se le puede dar de baja desde aquí —lo impide
 * `proteger_membresia_unidad`—, porque la propiedad es un hecho legal que
 * registra la administración.
 */
export async function quitarDeLaVivienda(membresiaId: string): Promise<void> {
  const { data, error } = await supabase
    .from("membresia_unidad")
    .update({ activo: false })
    .eq("id", membresiaId)
    .select("id");
  if (error) throw error;
  /*
    Quien no gestiona la vivienda no puede dar de baja a nadie: la política
    deja el `update` en cero filas **y no se queja**. La pantalla decía «se dio
    de baja» y la persona seguía ahí (13/10/2026).
  */
  if (!data?.length) {
    throw new Error(tx("No tienes permiso para dar de baja a esa persona."));
  }
}

/**
 * El contacto de emergencia de alguien de la vivienda.
 *
 * El formulario de editar lo pintaba, se podía cambiar, decía «Cambios
 * guardados» y **no se guardaba**: la edición solo escribía la visibilidad.
 * Es un dato de la membresía --a quién llamar si le pasa algo a esa persona
 * **en esta vivienda**--, así que quien la gestiona sí puede escribirlo.
 */
export async function guardarContactoDeEmergencia(
  membresiaId: string,
  contacto: { nombre: string; codigo: string; telefono: string },
): Promise<void> {
  const limpio = (v: string) => (v.trim() ? v.trim() : null);
  const { data, error } = await supabase
    .from("membresia_unidad")
    .update({
      contacto_emergencia_nombre: limpio(contacto.nombre),
      contacto_emergencia_codigo: limpio(contacto.codigo),
      contacto_emergencia_telefono: limpio(contacto.telefono.replace(/\D/g, "")),
    })
    .eq("id", membresiaId)
    .select("id");
  if (error) throw error;
  if (!data?.length) {
    throw new Error(tx("No tienes permiso para cambiar el contacto de esa persona."));
  }
}

/**
 * Lo que una persona puede hacer, sobre lo que su rol permite (18/11/2026):
 * registrar visitas y reservar zonas. Lo cambia quien gestiona la vivienda;
 * la base comprueba quién pide.
 */
export async function cambiarPrivilegios(
  membresiaId: string,
  privilegios: { registraVisitas: boolean; reservaZonas: boolean },
): Promise<void> {
  const { error } = await supabase.rpc("cambiar_privilegios_de_persona", {
    p_membresia_id: membresiaId,
    p_registra_visitas: privilegios.registraVisitas,
    p_reserva_zonas: privilegios.reservaZonas,
  });
  if (error) throw error;
}

/**
 * El propietario le da (o le quita) la renta corta al inquilino líder
 * (18/11/2026). Al dársela queda como no residente: no se vive donde se
 * alquila por noches.
 */
export async function darRentaCortaAlInquilino(membresiaId: string, dar: boolean): Promise<void> {
  const { error } = await supabase.rpc("dar_renta_corta_al_inquilino", {
    p_membresia_id: membresiaId,
    p_dar: dar,
  });
  if (error) throw error;
}
