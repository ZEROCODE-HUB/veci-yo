import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { UnidadFormModal } from "./UnidadFormModal";
import { unitToForm } from "../../types";
import type { Unidad } from "@/stores/admin-store";

/**
 * La ficha de un departamento (22/12/2026, FigJam #6 y #2).
 *
 * El estado lo cambia sola la base --al invitar al propietario y cuando
 * acepta--: elegirlo a mano rompía la cuenta del paso «Asigna los
 * propietarios». Y la tipología se dejó de usar. Ninguno de los dos se ofrece
 * ni viaja al guardar.
 */
const unidad = {
  id: 1,
  uuid: "u-101",
  codigo: "101",
  torreNumero: 1,
  piso: 1,
  estado: "aceptado",
} as unknown as Unidad;

describe("la ficha de un departamento", () => {
  it("no deja elegir el estado ni la tipología", () => {
    render(
      <UnidadFormModal
        visible
        editing={unidad}
        initial={unitToForm(unidad)}
        onClose={() => {}}
        onSave={vi.fn()}
      />,
    );

    expect(screen.getAllByText(/Código/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Estado/)).toBeNull();
    expect(screen.queryByText(/Tipología/)).toBeNull();
  });

  it("al guardar manda el código y el piso, sin estado", async () => {
    const guardar = vi.fn();
    render(
      <UnidadFormModal
        visible
        editing={unidad}
        initial={unitToForm(unidad)}
        onClose={() => {}}
        onSave={guardar}
      />,
    );

    fireEvent.click(screen.getByText("Guardar cambios"));
    await waitFor(() => expect(guardar).toHaveBeenCalled());
    const [form] = guardar.mock.calls[0];
    expect(form).toEqual({ codigo: "101", piso: "1", indiceVotacion: "" });
  });
});
