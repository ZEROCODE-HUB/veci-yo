/**
 * Garitas, niveles y torres se enlazan muchos a muchos (10/12/2026). Aquí vive
 * lo que dice si algo quedó suelto y lo que viene marcado por defecto al crear
 * uno nuevo. Puro, para comprobarlo sin montar pantallas.
 *
 * Reemplaza a la pestaña «¿Cuadra todo?» (pedido de Mijael, 10/12/2026): el
 * aviso va en el mismo sitio donde se ve la lista, y lo que ya cuadra lo trae
 * el formulario marcado, sin una pantalla aparte.
 */

type ConTorres = { torreIds?: string[] };

/** Una garita o un nivel que todavía no tiene torres enlazadas. */
export const sinTorres = (item: ConTorres): boolean => (item.torreIds ?? []).length === 0;

/** Una torre que ninguna garita atiende. */
export const torreSinGarita = (torre: { garitaIds?: string[] }): boolean =>
  (torre.garitaIds ?? []).length === 0;

const idsVivos = (items: Array<{ uuid?: string }>): string[] =>
  items.flatMap((i) => (i.uuid ? [i.uuid] : []));

/** Las garitas de acceso al edificio atienden a todas las torres; la de una torre, solo a la suya. */
const TIPOS_DE_ACCESO_GENERAL: readonly string[] = ["entrada_principal", "acceso_vehicular"];

/** Al crear una torre: las garitas principales y vehiculares vienen marcadas. */
export function garitasMarcadasAlCrearTorre(garitas: Array<{ uuid?: string; tipo?: string }>): string[] {
  return idsVivos(garitas.filter((g) => g.tipo !== undefined && TIPOS_DE_ACCESO_GENERAL.includes(g.tipo)));
}

/**
 * Al crear una torre: vienen marcados los niveles que ya son compartidos o no
 * tienen torre. Uno que usa una sola torre es el sótano propio de esa torre.
 */
export function nivelesMarcadosAlCrearTorre(niveles: Array<{ uuid: string; torreIds: string[] }>): string[] {
  return niveles.filter((n) => n.torreIds.length !== 1).map((n) => n.uuid);
}

/** Al crear una garita: principal y vehicular atienden a todas las torres. */
export function torresMarcadasAlCrearGarita(tipo: string, torres: Array<{ uuid?: string }>): string[] {
  return TIPOS_DE_ACCESO_GENERAL.includes(tipo) ? idsVivos(torres) : [];
}

/** Al crear un nivel: vienen todas las torres marcadas. */
export function torresMarcadasAlCrearNivel(torres: Array<{ uuid?: string }>): string[] {
  return idsVivos(torres);
}

/** Las dos listas tienen los mismos ids, sin importar el orden. */
export function mismosIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * Lo que una torre tiene de verdad, contado de lo creado y no de lo que
 * alguien tecleó (10/12/2026).
 */
export interface ConteoDeTorre {
  garitas: number;
  niveles: number;
  cocherasPrivadas: number;
  cocherasDeVisita: number;
}

export function conteoDeTorre(
  torre: { uuid?: string; garitaIds?: string[]; nivelIds?: string[] },
  estacionamientos: Array<{ torreId: string | null; tipo: "visitante" | "privado" }>,
): ConteoDeTorre {
  const suyos = estacionamientos.filter((e) => e.torreId && e.torreId === torre.uuid);
  return {
    garitas: torre.garitaIds?.length ?? 0,
    niveles: torre.nivelIds?.length ?? 0,
    cocherasPrivadas: suyos.filter((e) => e.tipo === "privado").length,
    cocherasDeVisita: suyos.filter((e) => e.tipo === "visitante").length,
  };
}
