import { describe, expect, it } from "vitest";
import { precioDelPaquete } from "./precioDelPaquete";

describe("precioDelPaquete", () => {
  it("con importe y moneda, el precio", () => {
    expect(precioDelPaquete({ precio: 10, moneda: "USD" })).toEqual({ monto: 10, moneda: "USD" });
  });

  it("sin importe, sin moneda o sin dato, nada: no se inventa un precio", () => {
    expect(precioDelPaquete({ precio: null, moneda: "USD" })).toBeNull();
    expect(precioDelPaquete({ precio: 10, moneda: null })).toBeNull();
    expect(precioDelPaquete(null)).toBeNull();
  });
});
