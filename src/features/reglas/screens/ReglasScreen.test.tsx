import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * «Gestión y Renta Corta» (22/12/2026, FigJam #11, #13 y #14): las tres
 * tarjetas de reglamento van bajo el título «Reglamentos», y la
 * administración sigue llegando desde aquí (menú Viviendas) al directorio de
 * la oficina, que dejó de estar en el Inicio.
 */
vi.mock("@/shared/hooks", () => ({
  useNavegacion: () => ({ navigate: vi.fn(), setOptions: vi.fn() }),
}));
vi.mock("../hooks/useReglas", () => ({
  useReglas: () => ({ role: "administrador", isTemporaryGuest: false, comoPersonal: false }),
}));
vi.mock("../components/reglas", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../components/reglas")>()),
  EquipoDelEdificioModal: () => null,
  ReglaAccionesModal: () => null,
  ReglaCumplimientoModal: () => null,
}));

const { ReglasScreen } = await import("./ReglasScreen");

describe("gestión y renta corta", () => {
  it("las tres tarjetas de reglamento van bajo «Reglamentos»", () => {
    render(<ReglasScreen />);
    expect(screen.getByRole("heading", { name: "Reglamentos" })).toBeDefined();
    expect(screen.getByText("Residente Permanente")).toBeDefined();
    expect(screen.getByText("Huésped Temporal")).toBeDefined();
    expect(screen.getByText("Guardia de Seguridad")).toBeDefined();
  });

  it("la administración llega al directorio de la oficina", () => {
    render(<ReglasScreen />);
    expect(screen.getByText("Directorio Oficina y Administración")).toBeDefined();
  });
});
