const PASOS_DE_TRA_Y_SIRE = new Set(["trasideEntrada", "trasideSalida"]);

/**
 * Los pasos del registro de un huésped que se enseñan.
 *
 * Los dos últimos --«TRA/SIRE entrada» y «TRA/SIRE salida»-- salen de los
 * reportes a la TRA y al SIRE, que solo existen en Colombia: fuera de allí
 * quedarían pendientes para siempre, así que no se enseñan (04/12/2026).
 */
export function pasosSegunLosReportes<T extends { key: string }>(
  pasos: readonly T[],
  reportaTraYSire: boolean,
): T[] {
  return pasos.filter((paso) => reportaTraYSire || !PASOS_DE_TRA_Y_SIRE.has(paso.key));
}
