import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { VerificacionesConsumo } from "./VerificacionesConsumo";

/*
  Los parámetros de la base se doblan con su valor de hoy: la prueba es de la
  pantalla, no de la tabla. Una clave que no esté aquí revienta.
*/
const PARAMETROS: Record<string, unknown> = { verificaciones_paquete_tamano: 10 };
const parametro = (clave: string) => {
  if (!(clave in PARAMETROS)) throw new Error(`Parámetro sin doblar: ${clave}`);
  return PARAMETROS[clave];
};
vi.mock("@/shared/hooks", async (original) => ({
  ...((await original()) as Record<string, unknown>),
  useParametrosDeLaBase: () => ({
    listo: true,
    numero: (clave: string) => parametro(clave) as number,
    texto: (clave: string) => parametro(clave) as string,
    booleano: (clave: string) => parametro(clave) as boolean,
    lista: (clave: string) => parametro(clave) as unknown[],
  }),
}));

/**
 * Las verificaciones de antecedentes del anfitrión (01/12/2026): un cupo que se
 * renueva cada mes y extra que no vencen. La compra se ofrece siempre, no solo
 * cuando quedan pocas, y pide confirmar antes de comprar.
 */
describe("VerificacionesConsumo", () => {
  it("ofrece comprar aunque queden muchas, y compra el paquete al confirmar", () => {
    const comprar = vi.fn();
    render(
      <VerificacionesConsumo
        verificaciones={{ incluidas: 20, suscritasUsadas: 0, suplementarias: 0 }}
        suscripcionActiva
        onComprarPaquete={comprar}
      />,
    );
    expect(screen.getByText("20 disponibles")).toBeTruthy();
    fireEvent.click(screen.getByText("Comprar 10 verificaciones extra"));
    // Todavía no: primero se confirma.
    expect(comprar).not.toHaveBeenCalled();
    expect(screen.getByText(/No vencen/)).toBeTruthy();
    fireEvent.click(screen.getByText("Comprar"));
    expect(comprar).toHaveBeenCalledWith(10);
  });

  it("dice que los extra no vencen, sin fecha", () => {
    render(
      <VerificacionesConsumo
        verificaciones={{ incluidas: 20, suscritasUsadas: 20, suplementarias: 4 }}
        suscripcionActiva
        onComprarPaquete={() => {}}
      />,
    );
    expect(screen.getByText("Verificaciones disponibles este mes")).toBeTruthy();
    expect(screen.getByText("Verificaciones extra (no vencen)")).toBeTruthy();
    expect(screen.getByText("4 disponibles")).toBeTruthy();
    expect(screen.queryByText(/vence /)).toBeNull();
  });

  it("sin suscripción no ofrece comprar", () => {
    render(
      <VerificacionesConsumo
        verificaciones={{ incluidas: 0, suscritasUsadas: 0, suplementarias: 0 }}
        onComprarPaquete={() => {}}
      />,
    );
    expect(screen.queryByText(/Comprar/)).toBeNull();
  });
});
