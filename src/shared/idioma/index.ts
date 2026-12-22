/**
 * Los idiomas de la app (01/12/2026).
 *
 * El español es el idioma en que se escribe el código, y cada texto es su
 * propia clave: `tx("Guardar")`, o tx`Faltan ${n} días` cuando lleva datos (su
 * clave es «Faltan {0} días»). Así el código se lee como siempre y un texto
 * que aún no está traducido sale en español en vez de salir una clave rara.
 *
 * Añadir un idioma es añadir sus archivos en `catalogos/` y una línea en
 * `IDIOMAS` (`npm run idiomas -- nuevo pt` los crea). `npm run idiomas` cuenta
 * lo que falta por traducir.
 *
 * Este módulo no toca la plataforma --lo importan los repositorios, que corren
 * también en Node--. Quien sabe qué idioma toca es `arranque.ts`, que corre
 * antes que cualquier pantalla; por eso un texto puede estar en una constante
 * de módulo. Cambiar de idioma reinicia la app.
 */
import { compilarPatrones, traducirConPatrones, type Patron } from "./patrones";
import { conVocabulario, mismoVocabulario, SIN_VOCABULARIO, VOCABULARIO_DE_SIEMPRE, type Vocabulario } from "./vocabulario";

export interface Idioma {
  codigo: string;
  /** Cómo se llama en su propio idioma. */
  nombre: string;
}

export const IDIOMAS: readonly Idioma[] = [
  { codigo: "es", nombre: "Español" },
  // Se enciende al terminar de revisar las pantallas en inglés (pausado el 01/12/2026).
  // { codigo: "en", nombre: "English" },
];

/** El idioma en que está escrito el código. */
export const IDIOMA_BASE = "es";

/** Los textos de un idioma: español → traducción. */
export interface Catalogo {
  /** Los textos de la app, los que van en `tx`. */
  app: Record<string, string>;
  /**
   * Los que llegan de la base: motivos de rechazo, avisos y listas. Los datos
   * que llevan dentro van como `{0}`, `{1}`.
   */
  servidor: Record<string, string>;
  /**
   * Valores que además significan algo en el código («Pendiente», «Anfitrión»):
   * se comparan en español y se traducen solo al pintarlos.
   */
  valores: Record<string, string>;
}

let codigoActual = IDIOMA_BASE;
let catalogo: Catalogo | null = null;
let patrones: Patron[] | null = null;
let vocabulario: Vocabulario = VOCABULARIO_DE_SIEMPRE;

export function idiomaActual(): string {
  return codigoActual;
}

/** Fija el idioma. Lo llama `arranque.ts` una vez; las pruebas, cuando lo necesitan. */
export function ponerIdioma(codigo: string, textos: Catalogo | null): void {
  codigoActual = textos ? codigo : IDIOMA_BASE;
  catalogo = textos;
  patrones = null;
}

/**
 * Las palabras del edificio en que se trabaja (`vocabulario.ts`). Lo fija la
 * navegación al saber el edificio, y vuelve a montar las pantallas si cambia.
 */
export function ponerVocabulario(v: Vocabulario): void {
  vocabulario = v;
}

export function vocabularioActual(): Vocabulario {
  return vocabulario;
}

/** El vocabulario solo cambia el español: otro idioma lo resuelve su catálogo. */
const conPalabras = (texto: string): string =>
  codigoActual === IDIOMA_BASE ? conVocabulario(texto, vocabulario) : texto;

/** Si hay algo que cambiar al pintar en español: un vocabulario que no es el de siempre. */
export function hayVocabularioPropio(): boolean {
  return codigoActual === IDIOMA_BASE && !mismoVocabulario(vocabulario, VOCABULARIO_DE_SIEMPRE);
}

/*
  Los valores que el código compara («Departamentos» como pestaña) se pintan
  sin `tx`. Se les aplica el vocabulario solo si son uno de los conocidos: un
  nombre que escribió alguien --«Edificio Los Pinos»-- no se toca.
*/
let valoresConocidos: Set<string> | null = null;
const esValorConocido = (texto: string): boolean =>
  (valoresConocidos ??= new Set<string>(require("./catalogos/claves.valores.json"))).has(texto);

const buscar = (grupo: Record<string, string>, clave: string): string | undefined =>
  Object.prototype.hasOwnProperty.call(grupo, clave) ? grupo[clave] || undefined : undefined;

/** Un valor suelto dentro de un texto: si es de los conocidos, traducido. */
function valorPintado(valor: unknown): string {
  const texto = String(valor);
  return catalogo && typeof valor === "string" ? (buscar(catalogo.valores, texto) ?? texto) : texto;
}

/** La clave de un texto con datos: «Faltan {0} días». */
export function claveDe(partes: readonly string[]): string {
  return partes.reduce((clave, parte, i) => (i === 0 ? parte : `${clave}{${i - 1}}${parte}`), "");
}

/** Un texto de la app en el idioma elegido. */
export function tx(textos: TemplateStringsArray | string, ...datos: unknown[]): string {
  if (typeof textos === "string") {
    return (catalogo && buscar(catalogo.app, textos)) || conPalabras(textos);
  }
  if (!catalogo) {
    return textos.reduce(
      (frase, parte, i) => (i === 0 ? conPalabras(parte) : `${frase}${String(datos[i - 1])}${conPalabras(parte)}`),
      "",
    );
  }
  const clave = claveDe(textos);
  const plantilla = buscar(catalogo.app, clave) ?? clave;
  return plantilla.replace(/\{(\d+)\}/g, (_, i: string) => valorPintado(datos[Number(i)]));
}

/**
 * Un texto que nombra una palabra del vocabulario y tiene que salir tal cual:
 * las opciones «Departamento» y «Apartamento» del selector donde se elige.
 */
export function txTal(texto: string): string {
  return SIN_VOCABULARIO + ((catalogo && buscar(catalogo.app, texto)) || texto);
}

/**
 * Un texto que no está escrito en el código: un motivo de rechazo de la base,
 * un aviso, el nombre de una opción de una lista. Lo que no se conoce --lo que
 * escribió una persona-- se devuelve igual.
 */
export function tr<T extends string | null | undefined>(texto: T): T {
  if (!catalogo || !texto) return texto;
  const exacto =
    buscar(catalogo.servidor, texto) ?? buscar(catalogo.valores, texto) ?? buscar(catalogo.app, texto);
  if (exacto !== undefined) return exacto as T;
  patrones ??= compilarPatrones({ ...catalogo.app, ...catalogo.servidor });
  return traducirConPatrones(texto, patrones, (dato) => valorPintado(dato)) as T;
}

/** Un valor del dominio al pintarlo. Solo los conocidos: lo demás no se toca. */
export function trValor(texto: string): string {
  if (catalogo) return buscar(catalogo.valores, texto) ?? texto;
  return hayVocabularioPropio() && esValorConocido(texto) ? conPalabras(texto) : texto;
}
