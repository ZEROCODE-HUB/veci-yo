import { describe, expect, it } from "vitest";
import { etiquetaDePiso } from "./piso.util";

describe("la etiqueta de un piso", () => {
  it("el 0 es el mezanine, venga como número o como texto", () => {
    expect(etiquetaDePiso(0)).toBe("Piso 0 (mezanine)");
    expect(etiquetaDePiso("0")).toBe("Piso 0 (mezanine)");
    expect(etiquetaDePiso(0, true)).toBe("0 (mezanine)");
  });

  it("los demás pisos llevan su número", () => {
    expect(etiquetaDePiso(5)).toBe("Piso 5");
    expect(etiquetaDePiso("12")).toBe("Piso 12");
    expect(etiquetaDePiso(5, true)).toBe("5");
  });

  it("sin piso no se inventa uno", () => {
    expect(etiquetaDePiso("")).toBe("");
    expect(etiquetaDePiso(null)).toBe("");
    expect(etiquetaDePiso(undefined)).toBe("");
  });
});
