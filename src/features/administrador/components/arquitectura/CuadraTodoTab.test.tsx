import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CuadraTodoTab } from "./CuadraTodoTab";
import { cuadraTodo } from "../../helpers/cuadraTodo";

/**
 * «¿Cuadra todo?» (10/12/2026): lo que se ve es lo que dice el cálculo, y cada
 * aviso lleva a la pestaña donde se arregla.
 */
const TORRES = [
  { uuid: "t1", numero: 1, nombre: "Torre A" },
  { uuid: "t2", numero: 2, nombre: "Torre B" },
];

describe("la pantalla «¿Cuadra todo?»", () => {
  it("en verde dice que todo cuadra y no enseña avisos", () => {
    const resumen = cuadraTodo({
      torres: TORRES,
      porterias: [{ uuid: "g1", nombre: "Principal", torreIds: ["t1", "t2"] }],
      niveles: [],
      estacionamientos: [],
    });
    render(<CuadraTodoTab resumen={resumen} onIr={vi.fn()} />);
    expect(screen.getByText("Todo cuadra")).toBeDefined();
    expect(screen.queryByText(/Ir a /)).toBeNull();
  });

  it("con algo suelto lo dice con su nombre y el botón lleva a la pestaña", async () => {
    const onIr = vi.fn();
    const resumen = cuadraTodo({
      torres: TORRES,
      porterias: [{ uuid: "g1", nombre: "Principal", torreIds: ["t1"] }],
      niveles: [{ uuid: "n1", nombre: "Sótano 1", torreIds: [] }],
      estacionamientos: [],
    });
    render(<CuadraTodoTab resumen={resumen} onIr={onIr} />);
    expect(screen.getByText("Falta enlazar algo")).toBeDefined();
    expect(screen.getByText("Una torre no tiene garita")).toBeDefined();
    expect(screen.getByText("Torre B")).toBeDefined();
    expect(screen.getByText("Un nivel o sótano no tiene torre")).toBeDefined();

    await userEvent.click(screen.getByText("Ir a Torres"));
    expect(onIr).toHaveBeenLastCalledWith("Torres");
    await userEvent.click(screen.getByText("Ir a Niveles"));
    expect(onIr).toHaveBeenLastCalledWith("Niveles");
  });

  it("una contradicción se pinta como tal", () => {
    const resumen = cuadraTodo({
      torres: TORRES,
      porterias: [{ uuid: "g1", nombre: "Principal", torreIds: ["t1", "t2"] }],
      niveles: [{ uuid: "n1", nombre: "Sótano 1", torreIds: ["t2"] }],
      estacionamientos: [{ codigo: "S1-01", torreId: "t1", nivelId: "n1" }],
    });
    render(<CuadraTodoTab resumen={resumen} onIr={vi.fn()} />);
    expect(screen.getByText("Hay datos que se contradicen")).toBeDefined();
    expect(screen.getByText("S1-01")).toBeDefined();
  });
});
