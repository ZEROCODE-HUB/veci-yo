import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AccionesDeLaVivienda } from "./AccionesDeLaVivienda";
import { loQueVeEnLaVivienda } from "../../helpers/loQueVeEnLaVivienda";

/**
 * El residente ve solo lo de vivir ahí (17/11/2026, plan aprobado por el
 * cliente): en Viviendas › Configuración no se le ofrece la renta corta, los
 * contratos ni los servicios. «Invitar» va junto a la gente de la vivienda
 * desde el 25/11/2026 y lo decide `puedeInvitar` en la pantalla.
 */

function montar(
  rol: Parameters<typeof loQueVeEnLaVivienda>[0],
  invitarPorPermiso: boolean,
  ir: { onPlan?: () => void; onFuncionalidades?: () => void } = {},
) {
  const ve = loQueVeEnLaVivienda(rol, invitarPorPermiso);
  render(
    <AccionesDeLaVivienda
      puedeConfigurarElAlojamiento={ve.puedeConfigurarElAlojamiento}
      puedeGestionarLaVivienda={ve.puedeGestionarLaVivienda}
      onPlan={ir.onPlan ?? (() => {})}
      onFuncionalidades={ir.onFuncionalidades ?? (() => {})}
      onContratos={() => {}}
      onServicios={() => {}}
    />,
  );
  return ve;
}

describe("el menú de la vivienda", () => {
  it("al residente no le ofrece invitar, renta corta, contratos ni servicios", () => {
    const ve = montar("residente", true);
    expect(ve.esSoloResidente).toBe(true);
    expect(ve.puedeInvitar).toBe(false);
    expect(screen.queryByText(/renta corta/i)).toBeNull();
    expect(screen.queryByText("Contratos de arrendamiento")).toBeNull();
    expect(screen.queryByText("Servicios contratados")).toBeNull();
  });

  it("al propietario sí (control positivo)", () => {
    const ve = montar("propietario", false);
    expect(ve.esSoloResidente).toBe(false);
    expect(ve.puedeInvitar).toBe(true);
    expect(screen.getAllByText(/renta corta/i)).toHaveLength(2);
    expect(screen.getByText("Contratos de arrendamiento")).toBeDefined();
    expect(screen.getByText("Servicios contratados")).toBeDefined();
  });

  it("al anfitrión le deja la renta corta, sin contratos ni servicios", () => {
    montar("coadministrador", false);
    expect(screen.getAllByText(/renta corta/i)).toHaveLength(2);
    expect(screen.queryByText("Contratos de arrendamiento")).toBeNull();
  });

  /*
    El plan y la configuración de la renta corta son dos filas que llevan a
    dos pantallas distintas (03/12/2026, el cliente).
  */
  it("el plan y la configuración de la renta corta van cada uno a su pantalla", () => {
    const onPlan = vi.fn();
    const onFuncionalidades = vi.fn();
    montar("propietario", false, { onPlan, onFuncionalidades });
    fireEvent.click(screen.getByRole("button", { name: "Mi plan de renta corta" }));
    expect(onPlan).toHaveBeenCalledTimes(1);
    expect(onFuncionalidades).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Configurar la renta corta" }));
    expect(onFuncionalidades).toHaveBeenCalledTimes(1);
    expect(onPlan).toHaveBeenCalledTimes(1);
  });
});
