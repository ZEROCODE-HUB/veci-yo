import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { ESPACIO_PARA_EL_FLOTANTE, useRellenoParaElFlotante } from "./espacioParaElFlotante";

/**
 * El botón de chat y llamadas tapaba los ⋮ de la última torre y del último
 * departamento a 390 px (23/12/2026, hoja de Aidee): esas pantallas llevan su
 * propio scroll y no dejaban el espacio del botón al final.
 */
function Relleno({ base }: { base?: number }) {
  return <Text>{String(useRellenoParaElFlotante(base))}</Text>;
}

afterEach(cleanup);

describe("useRellenoParaElFlotante", () => {
  it("dentro de las pestañas deja al final el espacio del botón", () => {
    render(
      <BottomTabBarHeightContext.Provider value={64}>
        <Relleno base={32} />
      </BottomTabBarHeightContext.Provider>,
    );
    expect(screen.getByText(String(ESPACIO_PARA_EL_FLOTANTE))).toBeDefined();
  });

  it("fuera de las pestañas no hay botón: queda el relleno de siempre", () => {
    render(<Relleno base={32} />);
    expect(screen.getByText("32")).toBeDefined();
  });

  it("el espacio alcanza para subir lo último por encima del botón (80 de alto + 56 de botón)", () => {
    expect(ESPACIO_PARA_EL_FLOTANTE).toBeGreaterThan(80 + 56);
  });
});
