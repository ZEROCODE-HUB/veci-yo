/**
 * Los días que le quedan a un periodo que termina el día `hasta`, contando
 * hoy (14/12/2026). Las dos fechas son `yyyy-MM-dd`; se cuentan en UTC para
 * que un cambio de horario no robe un día. Cero si ya terminó.
 */
export function diasQueQuedan(hasta: string, hoy: string): number {
  const dia = (iso: string) => {
    const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
    return Date.UTC(a, m - 1, d) / 86_400_000;
  };
  return Math.max(0, dia(hasta) - dia(hoy) + 1);
}
