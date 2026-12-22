import { describe, expect, it } from "vitest";
import { borradoCompleto, lineasDelBorrado } from "./borradoDeViviendas";

describe("lineasDelBorrado", () => {
  it("dice cuántas se borraron y que el número queda libre", () => {
    expect(lineasDelBorrado({ borradas: 260, ocultas: 0, conResidentes: [] })).toEqual([
      "Se eliminaron 260 departamentos. Sus números quedan libres para volver a crearlos.",
    ]);
    expect(lineasDelBorrado({ borradas: 1, ocultas: 0, conResidentes: [] })[0]).toMatch(/^Se eliminó 1 departamento/);
  });

  it("explica por qué algunas solo se ocultaron", () => {
    const lineas = lineasDelBorrado({ borradas: 3, ocultas: 2, conResidentes: [] });
    expect(lineas).toHaveLength(2);
    expect(lineas[1]).toMatch(/^2 departamentos se ocultaron .* tienen historial/);
    expect(lineas[1]).toMatch(/números siguen ocupados/);
  });

  it("nombra las que no se tocaron por tener residentes, con un tope", () => {
    const una = lineasDelBorrado({ borradas: 0, ocultas: 0, conResidentes: ["101"] });
    expect(una).toEqual(["No se eliminó 101 porque tiene residentes. Dalos de baja primero."]);
    const muchas = lineasDelBorrado({
      borradas: 0,
      ocultas: 0,
      conResidentes: ["101", "102", "103", "104", "105", "106", "107"],
    });
    expect(muchas[0]).toBe(
      "No se eliminaron 7 porque tienen residentes (101, 102, 103, 104, 105, 106…). Dalos de baja primero.",
    );
  });

  it("sin nada que hacer, lo dice", () => {
    expect(lineasDelBorrado({ borradas: 0, ocultas: 0, conResidentes: [] })).toEqual(["No había nada que eliminar."]);
  });
});

describe("borradoCompleto", () => {
  it("solo es completo si ninguna quedó por tener residentes", () => {
    expect(borradoCompleto({ borradas: 1, ocultas: 1, conResidentes: [] })).toBe(true);
    expect(borradoCompleto({ borradas: 1, ocultas: 0, conResidentes: ["101"] })).toBe(false);
  });
});
