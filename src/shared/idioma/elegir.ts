import { IDIOMA_BASE } from ".";
import { catalogoDe } from "./catalogos";

/**
 * Qué idioma toca: el guardado en este dispositivo, si hay textos para él; si
 * no, español.
 *
 * Desde el 01/12/2026 el idioma del teléfono **no cuenta** (decisión del
 * cliente: todo en español por defecto y sin selector, de momento). Como no
 * hay selector, nadie guarda otro idioma; quien revisa el inglés lo guarda a
 * mano (`localStorage["veciyo.idioma"] = "en"` en la web) y recarga.
 */
export function elegirIdioma(guardado: string | null): string {
  const codigo = guardado?.slice(0, 2).toLowerCase() ?? "";
  return codigo && catalogoDe(codigo) ? codigo : IDIOMA_BASE;
}
