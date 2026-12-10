/**
 * ¿Le toca este cupo de visita al guardia con garita? (10/12/2026)
 *
 * Es la misma regla que aplica la base al asignar (`el_cupo_es_de_mi_garita`):
 *   · un cupo con torre sigue a su torre;
 *   · uno sin torre dentro de un sótano enlazado sigue a las torres del sótano
 *     --basta que su garita atienda una--;
 *   · uno sin torre y sin sótano, o con un sótano todavía sin enlazar, es de todos.
 *
 * La pantalla la usa para no ofrecer lo que la base va a rechazar.
 */
export function cupoEsDeMiGarita(
  cupo: { torreId: string | null; nivelId: string | null },
  misTorres: readonly string[],
  enlacesDeNivel: ReadonlyArray<{ nivelId: string; torreId: string }>,
): boolean {
  if (cupo.torreId) return misTorres.includes(cupo.torreId);
  if (!cupo.nivelId) return true;
  const deSuNivel = enlacesDeNivel.filter((e) => e.nivelId === cupo.nivelId);
  return deSuNivel.length === 0 || deSuNivel.some((e) => misTorres.includes(e.torreId));
}
