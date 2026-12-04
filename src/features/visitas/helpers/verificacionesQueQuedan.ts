/** Lo que llega de `consumo_verificaciones` para una vivienda. */
export interface ConsumoDeVerificaciones {
  incluidas?: number;
  suscritasUsadas?: number;
  /** Las extra que quedan sin usar; no vencen. */
  suplementarias?: number;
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
