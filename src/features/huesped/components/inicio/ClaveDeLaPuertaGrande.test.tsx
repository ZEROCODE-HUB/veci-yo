import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ClaveDeLaPuertaGrande } from "./ClaveDeLaPuertaGrande";

const clave: { valor: string | null } = { valor: "4321" };
vi.mock("../../hooks/useClaveDeMiPuerta", () => ({ useClaveDeMiPuerta: () => clave.valor }));

/**
 * La clave grande del inicio del huésped (04/12/2026). Quién la recibe lo
 * decide la base (solo con la estancia en curso); aquí, que sin clave no se
 * pinta nada.
 */
describe("ClaveDeLaPuertaGrande", () => {
  it("con clave sale oculta, y el ojo la enseña y la vuelve a ocultar (14/12/2026)", () => {
    clave.valor = "4321";
    const { container } = render(<ClaveDeLaPuertaGrande unidadId="u" />);
    expect(screen.getByText("🔑 Clave de la puerta")).toBeTruthy();
    // Oculta: ni en el texto ni en lo que lee el lector de pantalla.
    expect(screen.queryByText("4321")).toBeNull();
    expect(container.innerHTML).not.toContain("4321");

    fireEvent.click(screen.getByLabelText("Mostrar la clave de la puerta"));
    expect(screen.getByText("4321")).toBeTruthy();

    fireEvent.click(screen.getByLabelText("Ocultar la clave de la puerta"));
    expect(screen.queryByText("4321")).toBeNull();
  });

  it("sin clave (sin estancia en curso) no pinta nada", () => {
    clave.valor = null;
    const { container } = render(<ClaveDeLaPuertaGrande unidadId="u" />);
    expect(container.textContent).toBe("");
  });
});
