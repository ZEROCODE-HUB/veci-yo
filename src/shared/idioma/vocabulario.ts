/**
 * Cómo se llaman el conjunto y sus viviendas en el edificio en que se trabaja
 * (22/12/2026, FigJam #1): «edificio» o «condominio», y «departamento» o
 * «apartamento». Lo elige la administración en Arquitectura › Condominio; si
 * no elige, la vivienda se llama como en su país (`pais.palabra_vivienda`) y
 * el conjunto conserva los textos de siempre.
 *
 * Los textos de la app se escriben una sola vez, con las palabras de siempre,
 * y `tx` las cambia aquí por las del edificio. Solo palabras enteras y solo en
 * el texto escrito en el código: lo que va dentro como dato --un nombre, una
 * dirección-- no se toca. Solo en español: en otro idioma lo decide su
 * catálogo.
 */

export type TipoDeConjunto = "edificio" | "condominio";
export type PalabraDeVivienda = "departamento" | "apartamento";

export interface Vocabulario {
  /** `null`: el edificio no eligió y los textos quedan como están. */
  conjunto: TipoDeConjunto | null;
  vivienda: PalabraDeVivienda;
}

export const VOCABULARIO_DE_SIEMPRE: Vocabulario = { conjunto: null, vivienda: "departamento" };

/**
 * Delante de una palabra que se nombra a sí misma --la opción «Departamento»
 * del selector en que se elige el vocabulario-- para que no la cambie. Es el
 * «word joiner» (U+2060): no se ve ni se lee. Lo pone `txTal`.
 */
export const SIN_VOCABULARIO = "\u2060";

/** Las formas de cada palabra que salen en la app, en minúscula. */
const FORMAS: Record<PalabraDeVivienda | TipoDeConjunto, readonly string[]> = {
  departamento: ["departamentos", "departamento", "deptos", "depto", "dptos", "dpto"],
  apartamento: ["apartamentos", "apartamento", "aptos", "apto", "aptos", "apto"],
  edificio: ["edificios", "edificio"],
  condominio: ["condominios", "condominio"],
};

type Cambio = { buscar: RegExp; poner: Map<string, string> };

/** Cada forma de `de` por la misma forma de `a`. */
function cambioDe(de: keyof typeof FORMAS, a: keyof typeof FORMAS): Cambio {
  const poner = new Map(FORMAS[de].map((forma, i) => [forma, FORMAS[a][i]]));
  const alternativas = [...FORMAS[de]].sort((x, y) => y.length - x.length).join("|");
  // «Palabra entera» a mano: \b no sabe de tildes ni de «ñ».
  return {
    buscar: new RegExp(`(?<![\\p{L}\\p{N}${SIN_VOCABULARIO}])(${alternativas})(?![\\p{L}\\p{N}])`, "giu"),
    poner,
  };
}

/** Respeta cómo estaba escrita: «Depto», «depto», «DEPTO». */
function conLaMismaForma(original: string, nueva: string): string {
  if (original === original.toUpperCase()) return nueva.toUpperCase();
  if (original[0] === original[0].toUpperCase()) return nueva[0].toUpperCase() + nueva.slice(1);
  return nueva;
}

function cambiosDe(v: Vocabulario): Cambio[] {
  const cambios: Cambio[] = [];
  if (v.vivienda === "apartamento") cambios.push(cambioDe("departamento", "apartamento"));
  if (v.conjunto === "condominio") cambios.push(cambioDe("edificio", "condominio"));
  if (v.conjunto === "edificio") cambios.push(cambioDe("condominio", "edificio"));
  return cambios;
}

/** Aplica un vocabulario a un texto. Pura: la usan `tx` y las pruebas. */
export function conVocabulario(texto: string, v: Vocabulario): string {
  return cambiosDe(v).reduce(
    (frase, { buscar, poner }) =>
      frase.replace(buscar, (hallada: string) =>
        conLaMismaForma(hallada, poner.get(hallada.toLowerCase()) ?? hallada),
      ),
    texto,
  );
}

export function mismoVocabulario(a: Vocabulario, b: Vocabulario): boolean {
  return a.conjunto === b.conjunto && a.vivienda === b.vivienda;
}

/** Para `key`: cambia cuando cambia el vocabulario. */
export function claveDelVocabulario(v: Vocabulario): string {
  return `${v.conjunto ?? "-"}:${v.vivienda}`;
}
