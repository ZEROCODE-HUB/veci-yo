import { IDIOMAS, IDIOMA_BASE } from ".";

/**
 * Qué idioma toca: el que la persona eligió; si no eligió, el del teléfono; y
 * si ese no está entre los nuestros, español.
 */
export function elegirIdioma(guardado: string | null, delTelefono: string | null): string {
  const conocido = (codigo: string | null) =>
    IDIOMAS.find((i) => i.codigo === codigo?.slice(0, 2).toLowerCase())?.codigo;
  return conocido(guardado) ?? conocido(delTelefono) ?? IDIOMA_BASE;
}

/** El idioma del teléfono, sin ninguna pieza nativa. */
export function idiomaDelTelefono(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale ?? null;
  } catch {
    return null;
  }
}
