import { describe, expect, it } from "vitest";
import { fichaDeTorre } from "./fichaDeTorre";

const base = {
  torre: { uuid: "t1", numero: 1, pisos: "", garitaIds: [], nivelIds: [] } as Parameters<typeof fichaDeTorre>[0]["torre"],
  unidades: [],
  estacionamientos: [],
  garitas: [],
  niveles: [],
};
const claves = (datos: Parameters<typeof fichaDeTorre>[0]) => fichaDeTorre(datos).map((l) => l.clave);

describe("fichaDeTorre", () => {
  it("sin nada que decir no devuelve ninguna línea", () => {
    expect(fichaDeTorre(base)).toEqual([]);
  });

  it("nunca devuelve una línea con el valor vacío", () => {
    const lineas = fichaDeTorre({
      ...base,
      torre: { ...base.torre, garitaIds: ["g1"], nivelIds: ["n1"] },
      garitas: [{ uuid: "g1", nombre: "   " }],
      niveles: [{ uuid: "n1", nombre: "" }],
    });
    expect(lineas).toEqual([]);
  });

  it("los pisos salen del rango de las viviendas, con el 0 si existe", () => {
    const unidades = [{ torreNumero: 1, piso: 0 }, { torreNumero: 1, piso: 12 }, { torreNumero: 2, piso: 99 }];
    expect(fichaDeTorre({ ...base, unidades }).find((l) => l.clave === "pisos")).toMatchObject({
      etiqueta: "Pisos",
      valor: "0 a 12",
    });
  });

  it("con un solo piso dice «Piso», no «Pisos»", () => {
    const unidades = [{ torreNumero: 1, piso: 3 }, { torreNumero: 1, piso: 3 }];
    expect(fichaDeTorre({ ...base, unidades }).find((l) => l.clave === "pisos")).toMatchObject({
      etiqueta: "Piso",
      valor: "3",
    });
  });

  it("sin viviendas cae al conteo declarado, y un conteo de 0 no sale", () => {
    expect(fichaDeTorre({ ...base, torre: { ...base.torre, pisos: "8" } })[0]).toMatchObject({ clave: "pisos", valor: "8" });
    expect(claves({ ...base, torre: { ...base.torre, pisos: "0" } })).toEqual([]);
  });

  it("cuenta solo las viviendas y las plazas de su torre", () => {
    const lineas = fichaDeTorre({
      ...base,
      unidades: [{ torreNumero: 1, piso: 1 }, { torreNumero: 2, piso: 1 }],
      estacionamientos: [
        { torreId: "t1", tipo: "privado" },
        { torreId: "t1", tipo: "privado" },
        { torreId: "t1", tipo: "visitante" },
        { torreId: "t2", tipo: "visitante" },
        { torreId: null, tipo: "visitante" },
      ],
    });
    expect(lineas.find((l) => l.clave === "departamentos")?.valor).toBe("1");
    expect(lineas.find((l) => l.clave === "estacionamientos")?.valor).toBe("2 privados · 1 de visita");
  });

  it("estacionamientos: 0 y 0 no pone línea; con solo una clase muestra las dos cifras", () => {
    expect(claves(base)).not.toContain("estacionamientos");
    const soloVisita = fichaDeTorre({ ...base, estacionamientos: [{ torreId: "t1", tipo: "visitante" }] });
    expect(soloVisita.find((l) => l.clave === "estacionamientos")?.valor).toBe("0 privados · 1 de visita");
  });

  it("las garitas y los niveles salen por nombre y solo los de la torre", () => {
    const lineas = fichaDeTorre({
      ...base,
      torre: { ...base.torre, garitaIds: ["g1", "g2"], nivelIds: ["n2"] },
      garitas: [
        { uuid: "g1", nombre: "Garita principal" },
        { uuid: "g2", nombre: "Vehicular" },
        { uuid: "g3", nombre: "De otra torre" },
      ],
      niveles: [
        { uuid: "n1", nombre: "Sótano 1" },
        { uuid: "n2", nombre: "Sótano 2" },
      ],
    });
    expect(lineas.find((l) => l.clave === "garitas")?.valor).toBe("Garita principal, Vehicular");
    expect(lineas.find((l) => l.clave === "niveles")?.valor).toBe("Sótano 2");
  });
});
