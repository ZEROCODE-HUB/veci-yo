import { describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DirectorioFiltros, type PestanaDelDirectorio } from "./DirectorioFiltros";
import { DirectorioVehiculoFila } from "./DirectorioVehiculoFila";
import type { Unidad } from "../types/directorio";

/**
 * Propietarios y Vehículos como filtros rápidos del Directorio (22/12/2026,
 * FigJam #12), con el filtro por torre de siempre y el de piso también en
 * todo lo que va por vivienda.
 */
function montar(subTab: PestanaDelDirectorio, onSubTab = vi.fn()) {
  render(
    <DirectorioFiltros
      search=""
      onSearch={vi.fn()}
      torre=""
      torres={["Torre 1", "Torre 2"]}
      onTorre={vi.fn()}
      subTab={subTab}
      onSubTab={onSubTab}
      soloRentaCorta={false}
      onSoloRentaCorta={vi.fn()}
      piso=""
      pisos={["1", "2"]}
      onPiso={vi.fn()}
      soloSinPropietario={false}
      onSoloSinPropietario={vi.fn()}
      nivel=""
      niveles={[]}
      onNivel={vi.fn()}
    />,
  );
  return onSubTab;
}

const pestanas = () => screen.getAllByRole("tab").map((t) => t.textContent);

describe("filtros rápidos del Directorio", () => {
  it("suma Propietarios y Vehículos a los que ya había", () => {
    montar("departamentos");
    expect(pestanas()).toEqual([
      "Departamentos",
      "Residentes",
      "Propietarios",
      "Vehículos",
      "Estacionamientos",
      "Depósitos",
    ]);
  });

  it("al tocar una pestaña la pide por su clave y la marca elegida", () => {
    const onSubTab = montar("propietarios");
    expect(screen.getByRole("tab", { name: "Propietarios" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Vehículos" }));
    expect(onSubTab).toHaveBeenCalledWith("vehiculos");
  });

  it("propietarios y vehículos conservan el filtro de torre y de piso, sin los de departamentos", () => {
    for (const pestana of ["propietarios", "vehiculos"] as const) {
      montar(pestana);
      expect(screen.getAllByText("Todas las torres").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Todos los pisos").length).toBeGreaterThan(0);
      expect(screen.queryByText("Renta corta")).toBeNull();
      cleanup();
    }
  });

  it("estacionamientos no tiene filtro de piso", () => {
    montar("estacionamientos");
    expect(screen.queryByText("Todos los pisos")).toBeNull();
  });
});

describe("la fila de un vehículo", () => {
  it("dice la placa, cómo es, de quién es y a qué vivienda va", () => {
    const onPress = vi.fn();
    render(
      <DirectorioVehiculoFila
        item={{
          clave: "u1-0",
          placa: "ABC123",
          tipo: "auto",
          marca: "Toyota",
          color: "Rojo",
          de: "visita",
          torreNumero: 1,
          codigo: "101",
          unidad: { id: "u1", uuid: "u1", codigo: "101", torreNumero: 1, piso: 1 } as unknown as Unidad,
        }}
        etiquetaDeTipo={(codigo) => (codigo === "auto" ? "Carro" : codigo)}
        onPress={onPress}
      />,
    );
    expect(screen.getByText("ABC123")).toBeDefined();
    expect(screen.getByText("Carro · Toyota · Rojo")).toBeDefined();
    expect(screen.getByText("Visita dentro · Torre 1 · Depto 101")).toBeDefined();
    fireEvent.click(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalled();
  });
});
