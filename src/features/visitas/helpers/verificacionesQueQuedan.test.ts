import { describe, expect, it } from "vitest";
import { avisoDeVerificaciones, verificacionesQueQuedan } from "./verificacionesQueQuedan";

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

describe("el aviso al registrar un huésped (14/12/2026)", () => {
  it("dice las que quedan del paquete mensual", () => {
    expect(avisoDeVerificaciones({ incluidas: 20, suscritasUsadas: 5, suplementarias: 0 })).toBe(
      "Te quedan 15 verificaciones de tu paquete mensual. Cada huésped usa 1 al completar su registro.",
    );
  });

  it("en singular con una, y suma las extra aparte", () => {
    expect(avisoDeVerificaciones({ incluidas: 20, suscritasUsadas: 19, suplementarias: 4 })).toBe(
      "Te queda 1 verificación de tu paquete mensual y 4 extra. Cada huésped usa 1 al completar su registro.",
    );
  });

  it("sin ninguna, avisa que habrá que aprobarlo a mano", () => {
    expect(avisoDeVerificaciones({ incluidas: 20, suscritasUsadas: 20, suplementarias: 0 })).toMatch(/aprobarlo a mano/);
  });

  it("sin datos todavía no dice nada", () => {
    expect(avisoDeVerificaciones(null)).toBeNull();
  });
});
