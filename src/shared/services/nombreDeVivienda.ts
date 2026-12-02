import { tx } from "@/shared/idioma";
/** Lo que hace falta de una vivienda para nombrarla. */
export interface ViviendaConNombre {
  /** El condominio: «Las Barranqueras 246». Es lo que trae `sesion.ts`. */
  direccion: string;
  /** La vivienda compuesta: «Torre 1 · 102». */
  alias?: string;
  /** El código de la unidad a secas: «102». */
  codigo?: string;
  /** Como la llama su dueño: «La playa». Si lo hay, manda sobre todo lo demás. */
  apodo?: string;
}

/**
 * Cómo se nombra una vivienda en la barra de arriba y en su desplegable.
 *
 * Decía dos cosas distintas en el mismo sitio: a un residente, **la vivienda**
 * («Torre 1 · 102»); a la portería y la administración, **el edificio**
 * («Admin · Las Barranqueras 246»). Y ese texto es justo el que se pulsa para
 * cambiar de sitio, así que nombrar solo la vivienda deja sin decir a cuál de
 * los dos edificios pertenece --que es lo único que distingue las filas del
 * desplegable para quien tiene casa en dos--.
 *
 * Decidido con el cliente el 01/10/2026 (REVISAR-A-OJO 81): las dos cosas.
 *
 * El detalle completo --con la torre-- se queda en la tarjeta de «Mis
 * viviendas», que es donde hay sitio. Aquí va el código a secas porque el
 * espacio es una línea que no se parte.
 *
 * Vive aquí, y no compuesto en cada pantalla, por lo que ya pasó con las horas
 * de los turnos: dos sitios que arman el mismo texto lo arman distinto --uno
 * escribía «08:00 - 16:00» y otro «08:00 a 16:00»-- y nada lo dice.
 */
export function nombreDeVivienda(vivienda: ViviendaConNombre): string {
  const { direccion, alias, codigo, apodo } = vivienda;

  /*
    El apodo manda y va solo, sin el edificio delante. Para eso se pone: quien
    llama «La playa» a su apartamento quiere leer «La playa», no «Las
    Barranqueras 246 · La playa».
  */
  const puesto = apodo?.trim();
  if (puesto) return puesto;

  // Sin edificio no hay nada que anteponer: queda lo que haya.
  if (!direccion) return alias || codigo || "";

  // Los datos de demostración y el modo incógnito no traen código de unidad.
  if (!codigo) return direccion;

  return `${direccion} · ${codigo}`;
}

/**
 * El rol con que se opera una vivienda, para la barra de arriba.
 *
 * La responsable de producto (16/10/2026): «aclarar el rol de Sofía; en el
 * selector de propiedades, indicar el rol». Quien es dueña de una vivienda y
 * huésped en otra tiene que leer cuál es cuál.
 */
const ETIQUETA_DE_ROL: Record<string, string> = {
  propietario: "Propietario",
  "propietario-no-residente": tx("Propietario no residente"),
  "inquilino-lider": "Inquilino líder",
  "huesped-temporal": "Huésped",
};

/**
 * Lo que es en la vivienda, cuando dice más que el rol con que opera: un
 * residente o un anfitrión entran con la vista del inquilino líder, y la barra
 * decía «Inquilino líder» a quien no lo es (17/11/2026).
 */
const ETIQUETA_DEL_PAPEL: Record<string, string> = {
  residente: "Residente",
  corresidente: "Residente",
  coadministrador: "Anfitrión",
};

export function etiquetaDeRol(rol: string | null | undefined, papel?: string | null): string {
  return (papel && ETIQUETA_DEL_PAPEL[papel]) || (rol && ETIQUETA_DE_ROL[rol]) || "";
}
