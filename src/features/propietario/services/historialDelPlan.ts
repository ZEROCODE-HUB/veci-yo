import { tx } from "@/shared/idioma";
import { formatDate } from "@/shared/utils";
import type { VerificacionHecha } from "./historialDeVerificaciones.repo";

/**
 * De dónde salió una verificación (04/12/2026). Una consulta que falló en el
 * proveedor no se descuenta de nada (`anotar_verificacion` no la cuenta), así
 * que se dice eso y no el origen. Sin origen, «Sin dato»: la base lo exige
 * desde el principio, pero no se inventa si faltara.
 */
export function deDondeSeDesconto(v: Pick<VerificacionHecha, "origen" | "resultado">): string {
  if (v.resultado === "error_proveedor") return tx("No se descontó: la consulta falló");
  if (v.origen === "paquete_base") return tx("Plan mensual");
  if (v.origen === "paquete_complementario") return tx("Extra");
  return tx("Sin dato");
}

/** El día en que se renueva el plan: el 1 del mes siguiente al de `hoy`. */
export function proximaRenovacion(hoy: Date): string {
  return formatDate(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1));
}
