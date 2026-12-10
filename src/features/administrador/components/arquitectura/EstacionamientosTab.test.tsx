import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { EstacionamientosTab } from "./EstacionamientosTab";

const TORRES = [
  { uuid: "t1", numero: 1, nombre: "Torre A" },
  { uuid: "t2", numero: 2, nombre: "Torre B" },
];

const nivel = (uuid: string, nombre: string, torreIds: string[]) => ({
  uuid,
  orden: 0,
  nombre,
  nomenclatura: nombre.slice(-2).toUpperCase(),
  torreIds,
});

/** «Sin torres» en el lugar (10/12/2026): un nivel sin torres lo dice en su fila. */
describe("la lista de niveles", () => {
  it("un nivel sin torres lleva «Sin torres»; el que usa alguna, no", () => {
    render(
      <EstacionamientosTab
        niveles={[nivel("n1", "Sótano S1", ["t1"]), nivel("n2", "Sótano S2", [])]}
        estacionamientos={[]}
        torres={TORRES}
        onCreate={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getAllByText("Sin torres")).toHaveLength(1);
    expect(screen.getByText(/Torre A · Nomenclatura S1 · 0 estacionamientos/)).toBeDefined();
    expect(screen.getByText(/^Nomenclatura S2 · 0 estacionamientos/)).toBeDefined();
  });

  it("todos con torre: no hay etiqueta", () => {
    render(
      <EstacionamientosTab
        niveles={[nivel("n1", "Sótano S1", ["t1", "t2"])]}
        estacionamientos={[]}
        torres={TORRES}
        onCreate={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.queryByText("Sin torres")).toBeNull();
  });
});
