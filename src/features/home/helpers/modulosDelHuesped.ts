import { tx } from "@/shared/idioma";

/** Los módulos que el huésped no usa hasta hacer el check-in (14/12/2026). */
export const MODULOS_TRAS_EL_CHECKIN = ["correspondencia", "visitas", "zonas-comunes", "anuncios"] as const;

/**
 * Lo que ve el huésped temporal en «Viviendas».
 *
 *   · El cuadro de honor, nunca: es del residente.
 *   · Anuncios, rotulado sin «encuestas»: está de paso y no vota.
 *   · Antes del check-in (14/12/2026, Mijael): solo «Mi alojamiento» y
 *     «Reglamentos» se abren; correspondencia, visitas, zonas comunes y
 *     anuncios se ven apagados, porque se habilitan al ingresar. La base dice
 *     lo mismo (`huesped_espera_el_checkin`): esto es solo la pantalla.
 *
 * Genérico sobre el módulo para no arrastrar las imágenes de `constants` a
 * las pruebas.
 */
export function modulosDelHuesped<M extends { id: string; label: string }>(
  modulos: readonly M[],
  alojamiento: M,
  esperaElCheckin: boolean,
): Array<M & { bloqueado: boolean }> {
  const bloqueados: readonly string[] = esperaElCheckin ? MODULOS_TRAS_EL_CHECKIN : [];
  return [...modulos.filter((m) => m.id !== "ranking"), alojamiento].map((m) => ({
    ...m,
    label: m.id === "anuncios" ? tx("Anuncios") : m.label,
    bloqueado: bloqueados.includes(m.id),
  }));
}
