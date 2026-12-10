import { tx } from "@/shared/idioma";

/**
 * Las secciones del menú «Configuración» de la administración, en su orden.
 *
 * Es la única fuente: el menú las pinta tal cual y la tarjeta «Tu edificio,
 * paso a paso» las usa de títulos de grupo, para que lo que se ve en una se
 * encuentre con el mismo nombre y en el mismo orden en la otra.
 */
export interface SeccionDeConfiguracion {
  key: string;
  label: string;
  screen: string;
}

export const CONFIG_ADMIN_OPCIONES: readonly SeccionDeConfiguracion[] = [
  { key: "arquitectura", label: tx("ARQUITECTURA"), screen: "AdministradorArquitectura" },
  { key: "permisos", label: tx("PERMISOS"), screen: "AdministradorPermisos" },
  { key: "seguridad", label: tx("SEGURIDAD"), screen: "AdministradorSeguridad" },
  { key: "coadministradores", label: tx("COADMINISTRADORES"), screen: "Coadministradores" },
  { key: "canales", label: tx("CANALES DEL CHAT"), screen: "AdministradorCanales" },
  { key: "reportes", label: tx("REPORTES"), screen: "AdministradorReportes" },
  { key: "reclamos", label: tx("CENTRO DE ATENCIÓN"), screen: "Reclamos" },
  { key: "zonas", label: tx("ZONAS COMUNES"), screen: "GestionZonas" },
];

/** El grupo de la tarjeta «paso a paso» que corresponde a una sección del menú. */
export interface GrupoDePasos {
  id: string;
  titulo: string;
}

export function grupoDeConfiguracion(key: string): GrupoDePasos {
  const seccion = CONFIG_ADMIN_OPCIONES.find((s) => s.key === key);
  if (!seccion) throw new Error(`No hay una sección de Configuración «${key}»`);
  return { id: seccion.key, titulo: seccion.label };
}
