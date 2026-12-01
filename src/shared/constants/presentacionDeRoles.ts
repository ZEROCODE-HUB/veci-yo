import { tx } from "@/shared/idioma";
import type { Ionicons } from "@expo/vector-icons";
import type { RolActivo } from "@/shared/types";

/**
 * Cómo se presenta cada rol al elegirlo: en la pantalla de elegir rol y en el
 * selector de la barra de arriba (Para Claude 174, 30/10/2026).
 */
export const PRESENTACION_DE_ROL: Record<
  NonNullable<RolActivo>,
  { titulo: string; descripcion: string; icono: keyof typeof Ionicons.glyphMap }
> = {
  administrador: {
    titulo: tx("Administrador"),
    descripcion: tx("Gestionar torres, unidades, zonas comunes y seguridad"),
    icono: "business-outline",
  },
  guardia: {
    titulo: "Seguridad",
    descripcion: tx("Registrar visitas, correspondencia e ingresos"),
    icono: "shield-checkmark-outline",
  },
  propietario: {
    titulo: "Propietario",
    descripcion: tx("Administrar tu vivienda y las personas que la habitan"),
    icono: "home-outline",
  },
  "propietario-no-residente": {
    titulo: tx("Propietario no residente"),
    descripcion: tx("Administrar tu vivienda sin vivir en ella"),
    icono: "home-outline",
  },
  "propietario-sin-propiedades": {
    titulo: "Propietario",
    descripcion: tx("Todavía no tienes ninguna vivienda asignada"),
    icono: "home-outline",
  },
  "inquilino-lider": {
    titulo: "Residente",
    descripcion: tx("Gestionar el día a día de tu vivienda"),
    icono: "key-outline",
  },
  "huesped-temporal": {
    titulo: "Huésped temporal",
    descripcion: tx("Ver tu alojamiento durante tu estadía"),
    icono: "bag-outline",
  },
  trabajador: {
    titulo: tx("Profesional permanente"),
    descripcion: tx("Anuncios, citófono y visitas de la vivienda, según lo que te permitan"),
    icono: "call-outline",
  },
  /*
    Operar la plataforma es un rol como los demás y se elige igual: quien además
    vive en un edificio tiene los dos y cambia cuando quiere. No es un permiso
    que se sume a otro, que es justo el error de la regla 8.
  */
  plataforma: {
    titulo: tx("Plataforma Veciyo"),
    descripcion: tx("Dar de alta edificios y atender el soporte de la aplicación"),
    icono: "globe-outline",
  },
};
