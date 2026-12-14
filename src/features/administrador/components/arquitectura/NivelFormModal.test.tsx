import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NivelFormModal } from "./NivelFormModal";

const TORRES = [
  { uuid: "t1", numero: 1, nombre: "Torre A" },
  { uuid: "t2", numero: 2, nombre: "Torre B" },
];

/**
 * Un nivel lo usan varias torres (10/12/2026): «¿Qué torres usan este nivel?».
 * Antes pedía **una** torre obligatoria y no se podía crear antes que las torres.
 */
function montar(props: Partial<React.ComponentProps<typeof NivelFormModal>> = {}) {
  const onSave = vi.fn().mockResolvedValue(true);
  render(
    <NivelFormModal
      visible
      editando={null}
      torres={TORRES}
      nomenclaturasUsadas={[]}
      onClose={() => {}}
      onSave={onSave}
      {...props}
    />,
  );
  return onSave;
}

describe("el formulario de un nivel", () => {
  it("ya no pide una sola torre obligatoria: ofrece casillas", () => {
    montar();
    expect(screen.getByText("¿Qué torres usan este nivel?")).toBeDefined();
    expect(screen.queryByText("Torre *")).toBeNull();
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
  });

  it("un nivel nuevo viene con todas las torres marcadas y se guarda así", async () => {
    const onSave = montar();
    const estados = screen.getAllByRole("checkbox").map((c) => c.getAttribute("aria-checked"));
    expect(estados).toEqual(["true", "true"]);
    await userEvent.type(screen.getByPlaceholderText("Ej: Sótano 1 o Planta baja"), "Sótano 1");
    await userEvent.type(screen.getByPlaceholderText("Ej: AS1"), "s1");
    await userEvent.click(screen.getByText("Guardar"));
    expect(onSave).toHaveBeenCalledWith({ nombre: "Sótano 1", nomenclatura: "S1", torreIds: ["t1", "t2"] });
  });

  it("se puede desmarcar una torre antes de guardar", async () => {
    const onSave = montar();
    await userEvent.type(screen.getByPlaceholderText("Ej: Sótano 1 o Planta baja"), "Sótano 1");
    await userEvent.type(screen.getByPlaceholderText("Ej: AS1"), "s1");
    await userEvent.click(screen.getByLabelText("¿Qué torres usan este nivel? Torre B"));
    await userEvent.click(screen.getByText("Guardar"));
    expect(onSave).toHaveBeenCalledWith({ nombre: "Sótano 1", nomenclatura: "S1", torreIds: ["t1"] });
  });

  it("se puede crear sin ninguna torre: se enlaza después desde la torre", async () => {
    const onSave = montar({ torres: [] });
    expect(screen.getByText(/Todavía no hay torres/)).toBeDefined();
    await userEvent.type(screen.getByPlaceholderText("Ej: Sótano 1 o Planta baja"), "Sótano 2");
    await userEvent.type(screen.getByPlaceholderText("Ej: AS1"), "S2");
    await userEvent.click(screen.getByText("Guardar"));
    expect(onSave).toHaveBeenCalledWith({ nombre: "Sótano 2", nomenclatura: "S2", torreIds: [] });
  });

  it("al editar, abre con las torres que ya usa", () => {
    montar({ editando: { nombre: "Sótano 1", nomenclatura: "S1", torreIds: ["t2"] } });
    const estados = screen.getAllByRole("checkbox").map((c) => c.getAttribute("aria-checked"));
    expect(estados).toEqual(["false", "true"]);
  });
});
