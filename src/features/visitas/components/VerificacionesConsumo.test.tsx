import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { VerificacionesConsumo } from "./VerificacionesConsumo";

/*
  Los parámetros de la base se doblan con su valor de hoy: la prueba es de la
  pantalla, no de la tabla. Una clave que no esté aquí revienta.
*/
const PARAMETROS: Record<string, unknown> = { verificaciones_paquete_tamano: 10, verificaciones_paquete_dias: 90 };
const parametro = (clave: string) => {
  if (!(clave in PARAMETROS)) throw new Error(`Parámetro sin doblar: ${clave}`);
  return PARAMETROS[clave];
};
const pago = { simulado: true };
vi.mock("@/shared/hooks", async (original) => ({
  ...((await original()) as Record<string, unknown>),
  usePagoSimulado: () => ({ urlDePago: pago.simulado ? "" : "https://pago", pagoSimulado: pago.simulado }),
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
 * renueva cada mes y extra que vencen a los 90 días (14/12/2026). La compra se ofrece siempre, no solo
 * cuando quedan pocas, y pide confirmar antes de comprar.
 */
describe("VerificacionesConsumo", () => {
  it("ofrece comprar aunque queden muchas, y compra el paquete al confirmar", () => {
    pago.simulado = true;
    const comprar = vi.fn(() => Promise.resolve());
    render(
      <VerificacionesConsumo
        verificaciones={{ incluidas: 20, suscritasUsadas: 0, suplementarias: 0 }}
        suscripcionActiva
        onComprarPaquete={comprar}
        precioDelPaquete={{ monto: 10, moneda: "USD" }}
      />,
    );
    expect(screen.getByText("Te quedan 20 de 20")).toBeTruthy();
    expect(screen.getByText("Usaste 0 este mes")).toBeTruthy();
    fireEvent.click(screen.getByText("Comprar 10 verificaciones extra"));
    // Todavía no: primero se confirma.
    expect(comprar).not.toHaveBeenCalled();
    expect(screen.getByText(/Duran 90 días desde hoy/)).toBeTruthy();
    // Sin pasarela, se dice que es de pruebas.
    expect(screen.getByText(/Modo de pruebas/)).toBeTruthy();
    fireEvent.click(screen.getByText("Pagar (modo de pruebas)"));
    expect(comprar).toHaveBeenCalledWith(10);
  });

  it("dice cuándo vencen los extra", () => {
    render(
      <VerificacionesConsumo
        verificaciones={{ incluidas: 20, suscritasUsadas: 20, suplementarias: 4, venceEn: "2027-03-14" }}
        suscripcionActiva
        onComprarPaquete={() => Promise.resolve()}
      />,
    );
    expect(screen.getByText("Verificaciones disponibles este mes")).toBeTruthy();
    expect(screen.getByText("Verificaciones extra (vencen el 14/03/2027)")).toBeTruthy();
    expect(screen.getByText("Te quedan 4 de 4")).toBeTruthy();
  });

  it("un paquete sin fecha (de antes del 14/12/2026) no inventa una", () => {
    render(
      <VerificacionesConsumo
        verificaciones={{ incluidas: 20, suscritasUsadas: 20, suplementarias: 4, venceEn: null }}
        suscripcionActiva
      />,
    );
    expect(screen.getByText("Verificaciones extra")).toBeTruthy();
    expect(screen.queryByText(/vencen/)).toBeNull();
  });

  it("sin suscripción no ofrece comprar", () => {
    render(
      <VerificacionesConsumo
        verificaciones={{ incluidas: 0, suscritasUsadas: 0, suplementarias: 0 }}
        onComprarPaquete={() => Promise.resolve()}
      />,
    );
    expect(screen.queryByText(/Comprar/)).toBeNull();
  });

  it("con pasarela de verdad no ofrece el pago de pruebas", () => {
    pago.simulado = false;
    render(
      <VerificacionesConsumo
        verificaciones={{ incluidas: 20, suscritasUsadas: 3, suplementarias: 0 }}
        suscripcionActiva
        onComprarPaquete={() => Promise.resolve()}
      />,
    );
    expect(screen.getByText("Usaste 3 este mes")).toBeTruthy();
    fireEvent.click(screen.getByText("Comprar 10 verificaciones extra"));
    expect(screen.queryByText("Pagar (modo de pruebas)")).toBeNull();
    expect(screen.queryByText(/Modo de pruebas/)).toBeNull();
  });
});
