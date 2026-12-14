import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LibroHuespedContenido } from "./LibroHuespedContenido";

/** Información de Alojamiento (04/12/2026, el cliente): la clave de la puerta, primero. */
describe("LibroHuespedContenido", () => {
  it("el acceso al alojamiento va antes del Wi-Fi", () => {
    render(
      <LibroHuespedContenido libro={{ wifiName: "Red", wifiPassword: "w1", doorPassword: "4321" }} />,
    );
    const acceso = screen.getByText("🔑 Acceso al alojamiento");
    const wifi = screen.getByText("📶 Conexión Wi-Fi");
    expect(acceso.compareDocumentPosition(wifi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // La de la puerta sale oculta y se ve con el ojo (14/12/2026); la del wifi, no.
    expect(screen.queryByText("4321")).toBeNull();
    expect(screen.getByText("w1")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Mostrar código / contraseña de la puerta"));
    expect(screen.getByText("4321")).toBeTruthy();
  });
});
