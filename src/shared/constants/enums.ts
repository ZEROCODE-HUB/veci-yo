import { tx } from "@/shared/idioma";
import type { Database } from "@/shared/types/database.types";

/**
 * Etiquetas de los enums de la base.
 *
 * Existe porque varias pantallas tenían su propia lista y se desincronizaban:
 * el selector de tipo de documento ofrecía `['Cédula', 'Pasaporte', 'DNI']`
 * mientras la base aceptaba seis valores, así que un extranjero con carné o
 * con PEP no podía registrarse, y "Cédula" era ambiguo entre la de ciudadanía
 * y la de extranjería.
 *
 * Cada diccionario es un `Record<EnumDeLaBase, string>`: si alguien agrega un
 * valor al enum y regenera los tipos, el `typecheck` falla hasta que aquí haya
 * una etiqueta. Ese es el punto de este archivo — no ahorrar líneas, sino que
 * el desfase no pueda pasar inadvertido.
 */

type Enums = Database["public"]["Enums"];

export const TIPO_DOCUMENTO: Record<Enums["tipo_documento"], string> = {
  cedula_ciudadania: tx("Cédula de ciudadanía"),
  cedula_extranjeria: tx("Cédula de extranjería"),
  dni: "DNI",
  carne_extranjeria: tx("Carné de extranjería"),
  ppt: tx("PPT (Permiso por Protección Temporal)"),
  pep: tx("PEP (ya no vigente)"),
  pasaporte: "Pasaporte",
  /*
    Los dos de un menor en Colombia. Faltaban: al decidir el 09/10/2026 que a
    un menor también se le pide documento --el ministerio lo exige por cada
    persona-- la lista no tenía ninguno que le sirviera, así que obligaba a
    marcar uno falso. Registro civil hasta los siete; tarjeta de identidad de
    los siete a los diecisiete.
  */
  registro_civil: tx("Registro civil de nacimiento"),
  tarjeta_identidad: tx("Tarjeta de identidad"),
};

/*
  Los que se **ofrecen** ya no salen de aquí: dependen del país del edificio y
  viven en `documento_del_pais`, que edita el dueño de la plataforma (Más →
  Países). `TIPO_DOCUMENTO` se queda para nombrar lo ya guardado --también un
  `pep` viejo--. Ver `@/shared/services/documentos.repo` (25/10/2026).
*/

// Los motivos de una estancia: lista `motivos_de_viaje` de la base (`useLista`, 28/10/2026).

/**
 * En que punto esta una vivienda.
 *
 * El selector del formulario de unidad llevaba su propia lista con
 * `config-pendiente` y `config-completado` **con guion medio**, y el enum de la
 * base los tiene con guion bajo. Al guardar iba con `as any`, asi que elegir
 * uno de esos dos estados hacia que Postgres rechazara la actualizacion --y el
 * administrador no tenia forma de saber por que--.
 *
 * «Invitado» se dice «Pendiente de aceptar» (22/12/2026, FigJam #7): es lo
 * que de verdad pasa, el propietario todavía no aceptó.
 */
export const ESTADO_UNIDAD: Record<Enums["estado_unidad"], string> = {
  disponible: "Disponible",
  invitado: "Pendiente de aceptar",
  aceptado: "Aceptado",
  config_pendiente: "Configuración pendiente",
  config_completado: "Configuración completada",
};

/*
  Los tipos de vehículo ya no viven aquí: son la lista `tipos_de_vehiculo` de
  la base, que el administrador renombra, ordena y oculta (`useLista`,
  28/10/2026). El enum `tipo_vehiculo` sigue mandando en los códigos.
*/

export const CATEGORIA_CORRESPONDENCIA: Record<
  Enums["categoria_correspondencia"],
  string
> = {
  delivery: "Delivery",
  sobres: "Sobres",
  paqueteria: "Paquetería",
};

export const ESTADO_ENCOMIENDA: Record<Enums["estado_encomienda"], string> = {
  buen_estado: "Buen estado",
  estado_intermedio: "Estado intermedio",
  mal_estado: "Mal estado",
};

/** Las etiquetas, para alimentar un `Select`. */
export const etiquetasDe = (diccionario: Record<string, string>) =>
  Object.values(diccionario);

/**
 * La clave del enum a partir de la etiqueta elegida.
 *
 * Devuelve `null` si no coincide ninguna, en vez de inventar un valor: un enum
 * inexistente lo rechazaría la base con un error poco claro.
 */
export function claveDeEtiqueta<T extends string>(
  diccionario: Record<T, string>,
  etiqueta: string,
): T | null {
  const par = Object.entries(diccionario).find(([, valor]) => valor === etiqueta);
  return par ? (par[0] as T) : null;
}

/**
 * Qué clase de acceso es una portería.
 *
 * El enum tiene dos valores desde la primera migración y la pantalla creaba
 * **todas** con `entrada_principal`, escrito a fuego: `acceso_vehicular` no
 * aparecía en ningún sitio de la aplicación. Un edificio con garaje no podía
 * registrar su acceso vehicular, que es justo donde más falta hace distinguir
 * una portería de otra --el guardia de la barrera no hace lo mismo que el de
 * la puerta--.
 */
export const TIPO_PORTERIA: Record<Enums["tipo_porteria"], string> = {
  entrada_principal: "Entrada peatonal",
  acceso_vehicular: "Acceso vehicular",
  // La garita de una torre, con su torre (16/11/2026).
  garita_torre: tx("Garita de torre"),
  // La administración escribe el nombre (14/12/2026): `porteria.tipo_personalizado`.
  personalizado: tx("Personalizado"),
};

/*
  Quién responde por un menor: lista `responsables_de_menor` de la base
  (`useLista`, 28/10/2026). Padre y madre no necesitan papel --su vínculo no se
  acredita con un permiso de viaje-- y el tutor legal sí; esa regla la aplica la
  base por código, no por el nombre.
*/
