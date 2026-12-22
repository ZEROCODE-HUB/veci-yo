import { describe, expect, it } from "vitest";
import { filasDeVehiculos, soloPropietarios, type ResidenteDelDirectorio } from "./filtrosDelDirectorio";
import type { VehiculoDelDirectorio } from "../services/vehiculos.repo";
import type { Unidad } from "../types/directorio";

const vivienda = (uuid: string, torreNumero: number, codigo: string): Unidad =>
  ({ id: uuid, uuid, torreNumero, codigo, piso: Number(codigo.slice(0, 1)) }) as unknown as Unidad;

const persona = (nombre: string, papel: string, unidad: Unidad): ResidenteDelDirectorio => ({
  clave: `${unidad.uuid}-${nombre}`,
  nombre,
  papel,
  torreNumero: unidad.torreNumero,
  codigo: unidad.codigo,
  unidad,
});

const auto = (placa: string, de: VehiculoDelDirectorio["de"] = "residente"): VehiculoDelDirectorio => ({
  placa,
  tipo: "Carro",
  marca: null,
  color: null,
  de,
});

describe("pestaña Propietarios", () => {
  it("deja solo a los propietarios, una fila por cada vivienda suya", () => {
    const a = vivienda("a", 1, "101");
    const b = vivienda("b", 1, "102");
    const filas = soloPropietarios([
      persona("Guillermo", "Propietario", a),
      persona("Laura", "Residente", a),
      persona("Guillermo", "Propietario", b),
      persona("Tomás", "Inquilino líder", b),
    ]);
    expect(filas.map((f) => `${f.nombre} ${f.codigo}`)).toEqual(["Guillermo 101", "Guillermo 102"]);
  });
});

describe("pestaña Vehículos", () => {
  it("un vehículo por fila, con su vivienda, por torre, depto y placa", () => {
    const t2 = vivienda("t2", 2, "101");
    const t1b = vivienda("t1b", 1, "205");
    const t1a = vivienda("t1a", 1, "102");
    const porVivienda: Record<string, VehiculoDelDirectorio[]> = {
      t2: [auto("AAA111")],
      t1b: [auto("ZZZ999"), auto("BBB222", "visita")],
      t1a: [auto("CCC333")],
    };
    const filas = filasDeVehiculos([t2, t1b, t1a], (u) => porVivienda[u.uuid ?? ""] ?? []);
    expect(filas.map((f) => `${f.torreNumero}-${f.codigo}-${f.placa}`)).toEqual([
      "1-102-CCC333",
      "1-205-BBB222",
      "1-205-ZZZ999",
      "2-101-AAA111",
    ]);
    expect(filas.find((f) => f.placa === "BBB222")?.de).toBe("visita");
    expect(new Set(filas.map((f) => f.clave)).size).toBe(filas.length);
  });

  it("sin vehículos no hay filas", () => {
    expect(filasDeVehiculos([vivienda("a", 1, "101")], () => [])).toEqual([]);
  });
});
