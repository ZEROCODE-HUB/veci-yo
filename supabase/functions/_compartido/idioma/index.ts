/**
 * Los textos que salen del servidor en el idioma de cada persona (01/12/2026).
 *
 * Es la misma regla que `tr()` de la app (`src/shared/idioma`): el español es
 * el texto y la clave; lo que no está en el catálogo --lo que escribió una
 * persona-- sale igual. Los catálogos y `patrones.ts` son copias que mantiene
 * `npm run idiomas`.
 *
 * Hoy todo el mundo tiene `perfil.idioma = 'es'`: la app no ofrece otro idioma.
 */
import en from "./en.servidor.json" with { type: "json" };
import { compilarPatrones, type Patron, traducirConPatrones } from "./patrones.ts";

const CATALOGOS: Record<string, Record<string, string>> = { en };
const compilados = new Map<string, Patron[]>();

export function traducir(texto: string, idioma: string | null | undefined): string {
  const catalogo = idioma ? CATALOGOS[idioma] : undefined;
  if (!catalogo || !texto) return texto;
  const exacto = Object.prototype.hasOwnProperty.call(catalogo, texto) ? catalogo[texto] : undefined;
  if (exacto) return exacto;
  let patrones = compilados.get(idioma!);
  if (!patrones) {
    patrones = compilarPatrones(catalogo);
    compilados.set(idioma!, patrones);
  }
  return traducirConPatrones(texto, patrones);
}
