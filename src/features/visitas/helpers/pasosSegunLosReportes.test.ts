import { describe, expect, it } from "vitest";
import { pasosSegunLosReportes } from "./pasosSegunLosReportes";

const PASOS = [
  { key: "preregistroEnviado" },
  { key: "verificacionPasada" },
  { key: "trasideEntrada" },
  { key: "trasideSalida" },
] as const;

describe("los pasos del registro según la vivienda reporte o no", () => {
  it("en Colombia van los seis, con la TRA y el SIRE", () => {
    expect(pasosSegunLosReportes(PASOS, true).map((p) => p.key)).toEqual([
      "preregistroEnviado",
      "verificacionPasada",
      "trasideEntrada",
      "trasideSalida",
    ]);
  });

  it("fuera de Colombia, sin los dos de TRA/SIRE y en el mismo orden", () => {
    expect(pasosSegunLosReportes(PASOS, false).map((p) => p.key)).toEqual([
      "preregistroEnviado",
      "verificacionPasada",
    ]);
  });
});
