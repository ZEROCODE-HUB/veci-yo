import { describe, expect, it } from "vitest";
import { conteoDeTorre, cuadraTodo, type DatosParaCuadrar } from "./cuadraTodo";

const torres = [
  { uuid: "t1", numero: 1, nombre: "Torre A" },
  { uuid: "t2", numero: 2, nombre: "Torre B" },
];

/** Un edificio que cuadra: una garita para las dos torres y un sótano compartido. */
const cuadrado = (): DatosParaCuadrar => ({
  torres,
  porterias: [{ uuid: "g1", nombre: "Garita principal", torreIds: ["t1", "t2"] }],
  niveles: [{ uuid: "n1", nombre: "Sótano 1", torreIds: ["t1", "t2"] }],
  estacionamientos: [{ codigo: "S1-01", torreId: "t1", nivelId: "n1" }],
});

describe("¿cuadra todo?", () => {
  it("un edificio enlazado sale en verde y sin avisos", () => {
    expect(cuadraTodo(cuadrado())).toEqual({ semaforo: "verde", hallazgos: [] });
  });

  it("un edificio sin nada aún también está en verde: no hay nada suelto", () => {
    expect(cuadraTodo({ torres: [], porterias: [], niveles: [], estacionamientos: [] }).semaforo).toBe("verde");
  });

  it("avisa de la torre que ninguna garita atiende, con su nombre", () => {
    const datos = cuadrado();
    datos.porterias[0].torreIds = ["t1"];
    const r = cuadraTodo(datos);
    expect(r.semaforo).toBe("amarillo");
    const aviso = r.hallazgos.find((h) => h.clave === "torres-sin-garita");
    expect(aviso?.detalle).toBe("Torre B");
    expect(aviso?.pestana).toBe("Torres");
  });

  it("sin garitas dice que no hay, en vez de enumerar todas las torres", () => {
    const datos = cuadrado();
    datos.porterias = [];
    const r = cuadraTodo(datos);
    expect(r.hallazgos.map((h) => h.clave)).toEqual(["sin-garitas"]);
    expect(r.hallazgos[0].pestana).toBe("Garitas");
  });

  it("avisa de la garita sin torre y de que su guardia ve todo", () => {
    const datos = cuadrado();
    datos.porterias.push({ uuid: "g2", nombre: "Garita vehicular", torreIds: [] });
    const aviso = cuadraTodo(datos).hallazgos.find((h) => h.clave === "garitas-sin-torre");
    expect(aviso?.detalle).toContain("Garita vehicular");
    expect(aviso?.detalle).toContain("ve todo el edificio");
  });

  it("avisa del nivel sin torre y del estacionamiento sin nivel", () => {
    const datos = cuadrado();
    datos.niveles.push({ uuid: "n2", nombre: "Sótano 2", torreIds: [] });
    datos.estacionamientos.push({ codigo: "T1-P01", torreId: "t1", nivelId: null });
    const claves = cuadraTodo(datos).hallazgos.map((h) => h.clave);
    expect(claves).toContain("niveles-sin-torre");
    expect(claves).toContain("estacionamientos-sin-nivel");
  });

  it("un cupo de una torre dentro de un nivel que esa torre no usa es rojo", () => {
    const datos = cuadrado();
    datos.niveles[0].torreIds = ["t2"];
    const r = cuadraTodo(datos);
    expect(r.semaforo).toBe("rojo");
    expect(r.hallazgos.find((h) => h.semaforo === "rojo")?.detalle).toBe("S1-01");
  });

  it("un nivel todavía sin enlaces no contradice a nadie: solo se avisa de que está suelto", () => {
    const datos = cuadrado();
    datos.niveles[0].torreIds = [];
    const r = cuadraTodo(datos);
    expect(r.hallazgos.some((h) => h.semaforo === "rojo")).toBe(false);
    expect(r.semaforo).toBe("amarillo");
  });
});

describe("lo que tiene una torre, contado y no tecleado", () => {
  it("cuenta garitas, niveles y cocheras de verdad", () => {
    const conteo = conteoDeTorre(
      { uuid: "t1", garitaIds: ["g1", "g2"], nivelIds: ["n1"] },
      [
        { torreId: "t1", tipo: "privado" },
        { torreId: "t1", tipo: "privado" },
        { torreId: "t1", tipo: "visitante" },
        { torreId: "t2", tipo: "visitante" },
        { torreId: null, tipo: "visitante" },
      ],
    );
    expect(conteo).toEqual({ garitas: 2, niveles: 1, cocherasPrivadas: 2, cocherasDeVisita: 1 });
  });

  it("una torre sin nada cuenta cero, no «vacío»", () => {
    expect(conteoDeTorre({ uuid: "t9" }, [])).toEqual({
      garitas: 0,
      niveles: 0,
      cocherasPrivadas: 0,
      cocherasDeVisita: 0,
    });
  });
});
