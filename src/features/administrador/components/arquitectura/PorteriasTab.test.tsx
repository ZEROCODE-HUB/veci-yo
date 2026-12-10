import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PorteriasTab } from "./PorteriasTab";

const TORRES = [
  { uuid: "t1", numero: 1, nombre: "Torre A" },
  { uuid: "t2", numero: 2, nombre: "Torre B" },
];

const montar = (items: Array<{ id: number; uuid: string; nombre: string; tipo: string; torreIds?: string[] }>) =>
  render(
    <PorteriasTab
      items={items as never}
      torres={TORRES}
      onCreate={vi.fn()}
      onUpdate={vi.fn()}
      onDelete={vi.fn()}
    />,
  );

/**
 * «Sin torres» en el lugar (10/12/2026): sustituye a la pestaña «¿Cuadra
 * todo?». Una garita sin torres enlazadas lo dice en su propia fila.
 */
describe("la lista de garitas", () => {
  it("una garita sin torres lleva la etiqueta «Sin torres»; la que atiende alguna, no", () => {
    montar([
      { id: 1, uuid: "g1", nombre: "Principal", tipo: "entrada_principal", torreIds: ["t1"] },
      { id: 2, uuid: "g2", nombre: "Barrera", tipo: "acceso_vehicular", torreIds: [] },
    ]);
    expect(screen.getAllByText("Sin torres")).toHaveLength(1);
    expect(screen.getByText(/Atiende: Torre A/)).toBeDefined();
  });

  it("todas enlazadas: no hay etiqueta", () => {
    montar([{ id: 1, uuid: "g1", nombre: "Principal", tipo: "entrada_principal", torreIds: ["t1", "t2"] }]);
    expect(screen.queryByText("Sin torres")).toBeNull();
  });

  it("una garita nueva se abre con todas las torres marcadas", async () => {
    montar([]);
    await userEvent.click(screen.getByText("+ Nueva garita"));
    const estados = screen.getAllByRole("checkbox").map((c) => c.getAttribute("aria-checked"));
    expect(estados).toEqual(["true", "true"]);
  });
});
