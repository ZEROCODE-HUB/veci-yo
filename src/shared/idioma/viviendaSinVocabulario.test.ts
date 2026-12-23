import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Una vivienda armada fuera de `tx` no pasa por el vocabulario del edificio:
 * la reserva confirmada decía «Dpto 101» en un edificio que usa «Apartamento»
 * (23/12/2026, hoja de Aidee). Ningún texto con plantilla que nombre la
 * vivienda --«Depto ${codigo}»-- puede quedar suelto: va dentro de `tx`.
 */
const SRC = resolve(__dirname, "..", "..");
const NOMBRA_LA_VIVIENDA = /(?<![\p{L}\p{N}])(dptos?|deptos?|departamentos?|aptos?|apartamentos?)(?![\p{L}\p{N}])/iu;

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return /\.tsx?$/.test(nombre) && !/\.test\./.test(nombre) ? [ruta] : [];
  });
}

const dentroDeTx = (nodo: ts.Node): boolean =>
  ts.isTaggedTemplateExpression(nodo.parent) && nodo.parent.tag.getText() === "tx";

/** Las plantillas `…${x}…` que nombran la vivienda sin pasar por `tx`. */
function plantillasSueltas(ruta: string): string[] {
  const fuente = ts.createSourceFile(ruta, readFileSync(ruta, "utf-8"), ts.ScriptTarget.Latest, true);
  const sueltas: string[] = [];
  const ver = (nodo: ts.Node) => {
    if (ts.isTemplateExpression(nodo) && !dentroDeTx(nodo)) {
      const literal = [nodo.head.text, ...nodo.templateSpans.map((s) => s.literal.text)].join("${}");
      if (NOMBRA_LA_VIVIENDA.test(literal)) {
        const { line } = fuente.getLineAndCharacterOfPosition(nodo.getStart());
        sueltas.push(`${relative(SRC, ruta).replace(/\\/g, "/")}:${line + 1} ${literal}`);
      }
    }
    ts.forEachChild(nodo, ver);
  };
  ver(fuente);
  return sueltas;
}

describe("la vivienda en los textos armados", () => {
  it("ninguna plantilla que nombre la vivienda queda fuera de tx", () => {
    expect(archivos(SRC).flatMap(plantillasSueltas)).toEqual([]);
  });
});
