/** El precio de un paquete extra, solo si la base dice importe y moneda. */
export function precioDelPaquete(
  cupo: { precio: number | null; moneda: string | null } | null | undefined,
): { monto: number; moneda: string } | null {
  if (!cupo || cupo.precio === null || !cupo.moneda) return null;
  return { monto: cupo.precio, moneda: cupo.moneda };
}
