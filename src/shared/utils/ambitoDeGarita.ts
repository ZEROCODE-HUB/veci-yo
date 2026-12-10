/**
 * Lo que le toca a un guardia con garita (10/12/2026): solo las viviendas de
 * las torres que su garita atiende. `null` es «sin límite» (no es guardia, no
 * tiene garita, o su garita todavía no atiende ninguna torre): todas.
 */
export function limitarAMiGarita<T extends { torreId: string }>(
  viviendas: readonly T[],
  torreIds: readonly string[] | null,
): T[] {
  return torreIds === null ? [...viviendas] : viviendas.filter((v) => torreIds.includes(v.torreId));
}
