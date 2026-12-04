import { describe, expect, it } from "vitest";
import { deDondeSeDesconto, proximaRenovacion } from "./historialDelPlan";

describe("de dónde se descontó una verificación", () => {
  it("plan mensual, extra y sin dato", () => {
    expect(deDondeSeDesconto({ origen: "paquete_base", resultado: "aprobada" })).toBe("Plan mensual");
    expect(deDondeSeDesconto({ origen: "paquete_complementario", resultado: "rechazada" })).toBe("Extra");
    expect(deDondeSeDesconto({ origen: null, resultado: "aprobada" })).toBe("Sin dato");
  });

  it("una consulta que falló no se descontó de nada", () => {
    expect(deDondeSeDesconto({ origen: "paquete_base", resultado: "error_proveedor" })).toBe(
      "No se descontó: la consulta falló",
    );
  });
});

describe("cuándo se renueva el plan", () => {
  it("el día 1 del mes siguiente, también al cambiar de año", () => {
    expect(proximaRenovacion(new Date(2026, 11, 4))).toBe("01/01/2027");
    expect(proximaRenovacion(new Date(2026, 0, 31))).toBe("01/02/2026");
  });
});
