import { hayVocabularioPropio, idiomaActual, IDIOMA_BASE, trValor } from "@/shared/idioma";

/**
 * Los valores que el código compara en español («Pendiente», «Anfitrión») se
 * traducen aquí, al pintarlos, y no donde se comparan ni donde se guardan.
 * Solo los de la lista `valores` del catálogo, y solo si son el texto entero:
 * lo que escribió una persona no se toca.
 */
type Jsx = (type: unknown, props: Record<string, unknown> | null, ...resto: unknown[]) => unknown;

const PROPIEDADES = ["accessibilityLabel", "placeholder", "aria-label"] as const;

const traducirHijos = (hijos: unknown): unknown =>
  typeof hijos === "string"
    ? trValor(hijos)
    : Array.isArray(hijos)
      ? hijos.map((h) => (typeof h === "string" ? trValor(h) : h))
      : hijos;

export function conTextosPintados<F>(jsx: F, esTexto: (type: unknown) => boolean): F {
  const crear = jsx as unknown as Jsx;
  const envuelta: Jsx = function (type, props, ...resto) {
    // En español solo hay algo que hacer si el edificio tiene sus palabras.
    if (!props || (idiomaActual() === IDIOMA_BASE && !hayVocabularioPropio())) return crear(type, props, ...resto);
    let nuevas = props;
    for (const p of PROPIEDADES) {
      const valor = props[p];
      if (typeof valor !== "string") continue;
      const traducido = trValor(valor);
      if (traducido !== valor) nuevas = { ...nuevas, [p]: traducido };
    }
    if (props.children !== undefined && esTexto(type)) {
      const hijos = traducirHijos(props.children);
      if (hijos !== props.children) nuevas = { ...nuevas, children: hijos };
    }
    return crear(type, nuevas, ...resto);
  };
  return envuelta as unknown as F;
}
