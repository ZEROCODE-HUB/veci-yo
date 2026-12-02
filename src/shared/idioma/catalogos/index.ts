import type { Catalogo } from "..";

/**
 * Un archivo por idioma y por grupo. Se cargan solo los del idioma elegido:
 * los `require` van dentro de la función a propósito.
 *
 * Los países llevan su nombre aparte porque son 245 y los genera
 * `scripts/idiomas/paises.mjs` con los nombres de Unicode.
 */
const CATALOGOS: Record<string, () => Catalogo> = {
  en: () => ({
    app: require("./en.app.json"),
    servidor: require("./en.servidor.json"),
    valores: { ...require("./en.paises.json"), ...require("./en.valores.json") },
  }),
};

export function catalogoDe(codigo: string): Catalogo | null {
  return CATALOGOS[codigo]?.() ?? null;
}
