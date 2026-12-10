import { tx } from "@/shared/idioma";

/**
 * «Piso 0 (mezanine)» para el 0 y «Piso 5» para el resto (10/12/2026). Con
 * `corto` va sin la palabra «Piso»: «0 (mezanine)», «5». Un piso que llega como
 * texto vacío se queda vacío: no se inventa uno.
 */
export function etiquetaDePiso(piso: number | string | null | undefined, corto = false): string {
  if (piso === null || piso === undefined || String(piso).trim() === "") return "";
  const n = Number(piso);
  if (Number.isFinite(n) && n === 0) return corto ? tx("0 (mezanine)") : tx("Piso 0 (mezanine)");
  return corto ? String(piso) : tx`Piso ${piso}`;
}
