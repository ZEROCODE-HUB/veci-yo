import { tx } from "@/shared/idioma";
/** Lo que llega de `consumo_verificaciones` para una vivienda. */
export interface ConsumoDeVerificaciones {
  incluidas?: number;
  suscritasUsadas?: number;
  /** Las extra que quedan sin usar de los paquetes que no han vencido. */
  suplementarias?: number;
  /**
   * `yyyy-MM-dd` en que vence el próximo paquete extra con saldo; nulo si no
   * hay o si es de antes del 14/12/2026, cuando no vencían.
   */
  venceEn?: string | null;
}

/**
 * Las verificaciones de antecedentes que le quedan a la vivienda: las del mes
 * que no se usaron más las extra. Nulo si todavía no se sabe.
 */
export function verificacionesQueQuedan(consumo: ConsumoDeVerificaciones | null): number | null {
  if (!consumo) return null;
  const delMes = Math.max(0, (consumo.incluidas ?? 0) - (consumo.suscritasUsadas ?? 0));
  return delMes + (consumo.suplementarias ?? 0);
}

/**
 * Lo que se le dice al anfitrión al registrar un huésped (14/12/2026, Mijael):
 * cuántas le quedan del paquete del mes, y las extra si tiene. Cada huésped
 * gasta una al completar su registro. Nulo si todavía no se sabe.
 */
export function avisoDeVerificaciones(consumo: ConsumoDeVerificaciones | null): string | null {
  if (!consumo) return null;
  const delMes = Math.max(0, (consumo.incluidas ?? 0) - (consumo.suscritasUsadas ?? 0));
  const extra = consumo.suplementarias ?? 0;
  if (delMes === 0 && extra === 0) {
    return tx("Ya no te quedan verificaciones este mes: este huésped no se verificará y tendrás que aprobarlo a mano. Puedes comprar extras en «Tu plan».");
  }
  const mes = delMes === 1
    ? tx("Te queda 1 verificación de tu paquete mensual")
    : tx`Te quedan ${delMes} verificaciones de tu paquete mensual`;
  const conExtra = extra > 0 ? tx` y ${extra} extra` : "";
  return `${mes}${conExtra}. ${tx("Cada huésped usa 1 al completar su registro.")}`;
}
