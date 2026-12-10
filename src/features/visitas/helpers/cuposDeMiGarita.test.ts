import { describe, expect, it } from "vitest";
import { cupoEsDeMiGarita } from "./cuposDeMiGarita";

const MIS_TORRES = ["t1", "t2"];
const ENLACES = [
  { nivelId: "n-mio", torreId: "t2" },
  { nivelId: "n-compartido", torreId: "t2" },
  { nivelId: "n-compartido", torreId: "t3" },
  { nivelId: "n-ajeno", torreId: "t3" },
];

describe("los cupos de visita que le tocan a mi garita", () => {
  it("un cupo con torre sigue a su torre", () => {
    expect(cupoEsDeMiGarita({ torreId: "t1", nivelId: null }, MIS_TORRES, ENLACES)).toBe(true);
    expect(cupoEsDeMiGarita({ torreId: "t3", nivelId: null }, MIS_TORRES, ENLACES)).toBe(false);
  });

  it("la torre del cupo manda sobre el sótano donde está", () => {
    expect(cupoEsDeMiGarita({ torreId: "t3", nivelId: "n-mio" }, MIS_TORRES, ENLACES)).toBe(false);
    expect(cupoEsDeMiGarita({ torreId: "t1", nivelId: "n-ajeno" }, MIS_TORRES, ENLACES)).toBe(true);
  });

  it("uno sin torre sigue a las torres de su sótano: basta que atienda una", () => {
    expect(cupoEsDeMiGarita({ torreId: null, nivelId: "n-mio" }, MIS_TORRES, ENLACES)).toBe(true);
    expect(cupoEsDeMiGarita({ torreId: null, nivelId: "n-compartido" }, MIS_TORRES, ENLACES)).toBe(true);
    expect(cupoEsDeMiGarita({ torreId: null, nivelId: "n-ajeno" }, MIS_TORRES, ENLACES)).toBe(false);
  });

  it("sin torre y sin sótano, o con un sótano sin enlazar, es de todos", () => {
    expect(cupoEsDeMiGarita({ torreId: null, nivelId: null }, MIS_TORRES, ENLACES)).toBe(true);
    expect(cupoEsDeMiGarita({ torreId: null, nivelId: "n-sin-enlaces" }, MIS_TORRES, ENLACES)).toBe(true);
  });
});
