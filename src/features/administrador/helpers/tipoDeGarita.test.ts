import { describe, expect, it } from "vitest";
import { tipoDeGarita } from "./tipoDeGarita";

describe("el nombre del tipo de una garita", () => {
  it("con «Personalizado» dice lo que escribió la administración", () => {
    expect(tipoDeGarita({ tipo: "personalizado", tipoPersonalizado: " Acceso de servicio " })).toBe("Acceso de servicio");
  });

  it("sin el nombre escrito dice «Personalizado», no un hueco", () => {
    expect(tipoDeGarita({ tipo: "personalizado", tipoPersonalizado: "" })).toBe("Personalizado");
  });

  it("los demás tipos, con su nombre de siempre aunque traigan texto", () => {
    expect(tipoDeGarita({ tipo: "acceso_vehicular", tipoPersonalizado: "otra cosa" })).toBe("Acceso vehicular");
  });
});
