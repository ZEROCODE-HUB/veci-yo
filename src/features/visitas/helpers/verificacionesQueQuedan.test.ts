import { describe, expect, it } from "vitest";
import { verificacionesQueQuedan } from "./verificacionesQueQuedan";

describe("verificacionesQueQuedan", () => {
  it("suma las del mes que quedan y las extra", () => {
    expect(verificacionesQueQuedan({ incluidas: 20, suscritasUsadas: 5, suplementarias: 10 })).toBe(25);
  });

  it("el mes agotado no resta de las extra", () => {
    expect(verificacionesQueQuedan({ incluidas: 3, suscritasUsadas: 7, suplementarias: 2 })).toBe(2);
  });

  it("sin consumo todavía, no se sabe: nulo, no cero", () => {
    expect(verificacionesQueQuedan(null)).toBeNull();
    expect(verificacionesQueQuedan({})).toBe(0);
  });
});
