import { tx } from "@/shared/idioma";
export type UbicacionFormValues = {
  nombre: string;
  direccion: string;
  ciudad: string;
  /**
   * Donde esta el edificio, en ISO 3166-1 alfa-2 --`CO`--.
   *
   * Era el **nombre** del pais hasta el 05/10/2026, y al guardar se recortaba
   * a dos letras: «Estados Unidos» acababa como `ES`. Ahora viaja el codigo de
   * principio a fin, que es lo que la base guarda.
   */
  pais: string;
  ruc: string;
  telefono: string;
  /**
   * El pais del telefono, en ISO 3166-1 alfa-2.
   *
   * Separado de `pais`, que es donde esta el edificio: el telefono de contacto
   * puede ser de otro sitio --una administradora que atiende desde Lima un
   * edificio en Bogota-- y el prefijo que hay que marcar es el del numero, no
   * el del portal.
   */
  codigoPais: string;
  email: string;
  /**
   * El numero de la policia que marca la porteria (15/10/2026). Se sugiere el
   * del pais del edificio; la administracion lo puede cambiar.
   */
  telefonoPolicia: string;
  /** En qué cobra el edificio (ISO 4217): la toman los contratos y las cuotas. */
  moneda: string;
  /** La del edificio (IANA): decide qué es «hoy» en reservas, visitas y avisos. */
  zonaHoraria: string;
  /** Texto libre que ven los vecinos en Soporte › Contacto. */
  horarioAtencion: string;
};

export const defaultUbicacion: UbicacionFormValues = {
  nombre: tx("Condominio Las Barranqueras"),
  direccion: tx("Av. Las Barranqueras 246"),
  ciudad: "Lima",
  pais: "PE",
  ruc: "20123456789",
  telefono: "999999000",
  codigoPais: "PE",
  email: "admin@barranqueras.com",
  telefonoPolicia: "105",
  moneda: "PEN",
  zonaHoraria: "America/Lima",
  horarioAtencion: "",
};
