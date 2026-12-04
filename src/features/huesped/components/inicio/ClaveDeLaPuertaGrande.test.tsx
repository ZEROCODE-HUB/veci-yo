import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ClaveDeLaPuertaGrande } from "./ClaveDeLaPuertaGrande";

const clave: { valor: string | null } = { valor: "4321" };
vi.mock("../../hooks/useClaveDeMiPuerta", () => ({ useClaveDeMiPuerta: () => clave.valor }));

/**
 * La clave grande del inicio del huésped (04/12/2026). Quién la recibe lo
 * decide la base (solo con la estancia en curso); aquí, que sin clave no se
 * pinta nada.
 */
describe("ClaveDeLaPuertaGrande", () => {
  it("con clave la enseña", () => {
    clave.valor = "4321";
    render(<ClaveDeLaPuertaGrande unidadId="u" />);
    expect(screen.getByText("4321")).toBeTruthy();
    expect(screen.getByText("🔑 Clave de la puerta")).toBeTruthy();
  });

  it("sin clave (sin estancia en curso) no pinta nada", () => {
    clave.valor = null;
    const { container } = render(<ClaveDeLaPuertaGrande unidadId="u" />);
    expect(container.textContent).toBe("");
  });
});
