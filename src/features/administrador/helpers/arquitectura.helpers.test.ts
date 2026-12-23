import { describe, expect, it } from "vitest";
import {
  codigoConNivel,
  nombreDeTorre,
  ordenDeViviendas,
  planDeTorre,
  prefijoDeTorre,
  resumenDeTorre,
  siguientesCodigos,
} from "./arquitectura.helpers";

/**
 * Lo que se crea al dar de alta una torre (16/11/2026). El cliente: «pone 3
 * departamentos del piso 5 al 7, ah entonces se van a crear 9».
 */
describe("los departamentos de una torre", () => {
  it("3 por piso del 5 al 7 son 9, con su piso", () => {
    const { viviendas, motivo } = planDeTorre(
      { desde: "5", hasta: "7", porPiso: "3", numeracion: "numero" },
      500,
    );
    expect(motivo).toBe("");
    expect(viviendas.map((v) => v.codigo)).toEqual([
      "501", "502", "503", "601", "602", "603", "701", "702", "703",
    ]);
    expect(viviendas.map((v) => v.piso)).toEqual([5, 5, 5, 6, 6, 6, 7, 7, 7]);
  });

  it("con letras: 5A a 7C, y el piso no se adivina dividiendo", () => {
    const { viviendas } = planDeTorre(
      { desde: 5, hasta: 7, porPiso: 3, numeracion: "letra" },
      500,
    );
    expect(viviendas.map((v) => v.codigo)).toEqual([
      "5A", "5B", "5C", "6A", "6B", "6C", "7A", "7B", "7C",
    ]);
    expect(viviendas.find((v) => v.codigo === "7B")?.piso).toBe(7);
  });

  it("del piso 10 en adelante el código sigue siendo piso + puerta", () => {
    const { viviendas } = planDeTorre({ desde: 10, hasta: 10, porPiso: 2, numeracion: "numero" }, 500);
    expect(viviendas).toEqual([
      { codigo: "1001", piso: 10 },
      { codigo: "1002", piso: 10 },
    ]);
  });

  it("todo vacío no crea nada y no se queja: la torre puede ir sin departamentos", () => {
    expect(planDeTorre({ desde: "", hasta: "", porPiso: "", numeracion: "numero" }, 500)).toEqual({
      viviendas: [],
      motivo: "",
    });
  });

  it("lo que no vale dice por qué en vez de no crear nada en silencio", () => {
    const tope = 500;
    expect(planDeTorre({ desde: "7", hasta: "5", porPiso: "3", numeracion: "numero" }, tope).motivo).toMatch(/menor/);
    expect(planDeTorre({ desde: "5", hasta: "", porPiso: "3", numeracion: "numero" }, tope).motivo).toMatch(/Completa/);
    expect(planDeTorre({ desde: "1", hasta: "2", porPiso: "27", numeracion: "letra" }, tope).motivo).toMatch(/26/);
    expect(planDeTorre({ desde: "1", hasta: "50", porPiso: "20", numeracion: "numero" }, tope).motivo).toMatch(/máximo 500/);
  });

  it("el piso 0 (mezanine) se puede: 001, 002 con números y 0A, 0B con letras", () => {
    const numeros = planDeTorre({ desde: 0, hasta: 1, porPiso: 2, numeracion: "numero" }, 500);
    expect(numeros.motivo).toBe("");
    expect(numeros.viviendas).toEqual([
      { codigo: "001", piso: 0 },
      { codigo: "002", piso: 0 },
      { codigo: "101", piso: 1 },
      { codigo: "102", piso: 1 },
    ]);
    const letras = planDeTorre({ desde: "0", hasta: "0", porPiso: "2", numeracion: "letra" }, 500);
    expect(letras.viviendas).toEqual([
      { codigo: "0A", piso: 0 },
      { codigo: "0B", piso: 0 },
    ]);
  });

  it("un piso negativo no se acepta: los sótanos son niveles, no pisos con departamentos", () => {
    const { viviendas, motivo } = planDeTorre({ desde: "-1", hasta: "3", porPiso: "2", numeracion: "numero" }, 500);
    expect(viviendas).toEqual([]);
    expect(motivo).toMatch(/desde el 0/);
    expect(planDeTorre({ desde: "0", hasta: "-2", porPiso: "2", numeracion: "numero" }, 500).viviendas).toEqual([]);
  });

  it("la vista previa nombra el piso 0 como mezanine", () => {
    const { viviendas } = planDeTorre({ desde: 0, hasta: 2, porPiso: 1, numeracion: "numero" }, 500);
    expect(resumenDeTorre(viviendas)).toBe(
      "Se crearán 3 departamentos: pisos 0 (mezanine) a 2, 1 por piso (001, 101, 201)",
    );
  });

  it("la vista previa cuenta y enseña los tramos de cada piso", () => {
    const { viviendas } = planDeTorre({ desde: 5, hasta: 7, porPiso: 3, numeracion: "numero" }, 500);
    expect(resumenDeTorre(viviendas)).toBe(
      "Se crearán 9 departamentos: pisos 5 a 7, 3 por piso (501–503, 601–603, 701–703)",
    );
    const letras = planDeTorre({ desde: 5, hasta: 7, porPiso: 3, numeracion: "letra" }, 500).viviendas;
    expect(resumenDeTorre(letras)).toContain("(5A–5C, 6A–6C, 7A–7C)");
  });

  it("con muchos pisos recorta el medio", () => {
    const { viviendas } = planDeTorre({ desde: 1, hasta: 20, porPiso: 4, numeracion: "numero" }, 500);
    expect(resumenDeTorre(viviendas)).toBe(
      "Se crearán 80 departamentos: pisos 1 a 20, 4 por piso (101–104, 201–204, …, 2001–2004)",
    );
  });
});

describe("los códigos de los estacionamientos de un nivel", () => {
  it("privados S1-01… y de visita S1-V01…", () => {
    expect(siguientesCodigos("S1", "privado", 3, [])).toEqual(["S1-01", "S1-02", "S1-03"]);
    expect(siguientesCodigos("S1", "visitante", 2, [])).toEqual(["S1-V01", "S1-V02"]);
  });

  it("siguen la numeración que ya hay, sin mezclar privados y de visita", () => {
    const hay = ["S1-01", "S1-07", "S1-V02", "S2-15", "T1-P01"];
    expect(siguientesCodigos("S1", "privado", 2, hay)).toEqual(["S1-08", "S1-09"]);
    expect(siguientesCodigos("S1", "visitante", 1, hay)).toEqual(["S1-V03"]);
    expect(siguientesCodigos("S2", "privado", 1, hay)).toEqual(["S2-16"]);
  });

  it("el código se muestra con su nivel", () => {
    expect(codigoConNivel("S1-03", "Sótano 1")).toBe("S1-03 · Sótano 1");
    expect(codigoConNivel("T1-P01", null)).toBe("T1-P01");
  });
});

describe("prefijoDeTorre (11/12/2026: la segunda torre no podía tener su 101)", () => {
  it("usa la letra o el número corto del nombre", () => {
    expect(prefijoDeTorre("Torre B", 2)).toBe("B-");
    expect(prefijoDeTorre("Bloque 2", 2)).toBe("2-");
  });
  it("con un nombre largo o vacío usa el número de torre", () => {
    expect(prefijoDeTorre("Torre Norte", 3)).toBe("T3-");
    expect(prefijoDeTorre("", 2)).toBe("T2-");
  });
  it("el plan pone el prefijo delante de cada número", () => {
    const { viviendas } = planDeTorre({ desde: 1, hasta: 1, porPiso: 2, numeracion: "numero", prefijo: "B-" }, 50);
    expect(viviendas.map((v) => v.codigo)).toEqual(["B-101", "B-102"]);
  });
});

/**
 * La lista de una torre saltaba del piso 32 al 5 (22/12/2026, FigJam #8):
 * se ordenaba por código como texto.
 */
describe("el orden de los departamentos", () => {
  const v = (codigo: string, piso: number, torreNumero = 1) => ({ codigo, piso, torreNumero });

  it("por piso como número, no por código como texto", () => {
    const lista = [v("3201", 32), v("501", 5), v("1001", 10), v("502", 5), v("001", 0)];
    expect(lista.sort(ordenDeViviendas).map((x) => x.codigo)).toEqual(["001", "501", "502", "1001", "3201"]);
  });

  it("dentro del piso, los números como números y las letras en orden", () => {
    const lista = [v("5B", 5), v("510", 5), v("5A", 5), v("59", 5)];
    expect(lista.sort(ordenDeViviendas).map((x) => x.codigo)).toEqual(["5A", "5B", "59", "510"]);
  });

  it("primero la torre: la B-101 va después de toda la torre 1", () => {
    const lista = [v("B-101", 1, 2), v("3201", 32, 1), v("101", 1, 1)];
    expect(lista.sort(ordenDeViviendas).map((x) => x.codigo)).toEqual(["101", "3201", "B-101"]);
  });
});

describe("nombreDeTorre", () => {
  it("la torre se llama por su nombre, no por su número (hoja de Aidee, 23/12/2026)", () => {
    expect(nombreDeTorre({ nombre: "Torre A", numero: 1 })).toBe("Torre A");
  });

  it("sin nombre, por su número", () => {
    expect(nombreDeTorre({ nombre: "  ", numero: 2 })).toBe("Torre 2");
    expect(nombreDeTorre({ nombre: null, numero: 3 })).toBe("Torre 3");
  });
});
