import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { PasoDeConfiguracion } from "./PasoDeConfiguracion";

/** Los pasos de «Configurar la renta corta» (14/12/2026). */
describe("un paso de la configuración", () => {
  it("dice su número, su título y qué se decide, y lleva sus tarjetas debajo", () => {
    render(
      <PasoDeConfiguracion numero={2} titulo="Llegada y salida" explicacion="Horarios.">
        <Text>Horario de entrada</Text>
      </PasoDeConfiguracion>,
    );
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("Llegada y salida")).toBeTruthy();
    expect(screen.getByText("Horarios.")).toBeTruthy();
    expect(screen.getByText("Horario de entrada")).toBeTruthy();
  });
});
