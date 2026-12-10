import { describe, expect, it } from "vitest";
import { limitarAMiGarita } from "./ambitoDeGarita";

const VIVIENDAS = [
  { codigo: "101", torreId: "a" },
  { codigo: "201", torreId: "b" },
  { codigo: "301", torreId: "c" },
];

describe("las viviendas que le tocan a un guardia", () => {
  it("con garita, solo las de las torres que atiende", () => {
    expect(limitarAMiGarita(VIVIENDAS, ["a", "c"]).map((v) => v.codigo)).toEqual(["101", "301"]);
  });

  it("una lista de torres vacía no deja ver ninguna (`null`, no `[]`, es lo que dice «sin límite»)", () => {
    expect(limitarAMiGarita(VIVIENDAS, [])).toEqual([]);
  });

  it("sin límite, todas", () => {
    expect(limitarAMiGarita(VIVIENDAS, null)).toHaveLength(3);
  });
});
