import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ResumenDeRentaCorta } from "./ResumenDeRentaCorta";

const consumo: { datos: { incluidas: number; suscritasUsadas: number; suplementarias: number } | null } = {
  datos: { incluidas: 20, suscritasUsadas: 5, suplementarias: 10 },
};
vi.mock("../hooks/useConsumoVerificaciones", () => ({
  useConsumoVerificaciones: () => consumo,
}));

/**
 * El resumen de la renta corta (Visitas › Huéspedes y al crear un huésped
 * temporal). Desde el 03/12/2026 solo cuenta antecedentes: TRA y SIRE no tienen
 * límite. Desde el 04/12/2026 son dos botones: el plan y la configuración.
 */
describe("ResumenDeRentaCorta", () => {
  it("dice cuántas verificaciones quedan, contando las extra, y nada de TRA ni SIRE", () => {
    consumo.datos = { incluidas: 20, suscritasUsadas: 5, suplementarias: 10 };
    render(<ResumenDeRentaCorta unidadId="u" onVerPlan={() => {}} onConfigurar={() => {}} />);
    expect(screen.getByText("Este mes te quedan 25 verificaciones de antecedentes")).toBeTruthy();
    expect(screen.queryByText(/TRA|SIRE/)).toBeNull();
    expect(screen.queryByText("Huésped no verificado")).toBeNull();
  });

  it("cada botón lleva a lo suyo", () => {
    const plan = vi.fn();
    const configurar = vi.fn();
    render(<ResumenDeRentaCorta unidadId="u" onVerPlan={plan} onConfigurar={configurar} />);
    fireEvent.click(screen.getByRole("button", { name: "Tu plan" }));
    expect(plan).toHaveBeenCalledTimes(1);
    expect(configurar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Configuración de renta corta" }));
    expect(configurar).toHaveBeenCalledTimes(1);
  });

  it("sin verificaciones avisa antes de registrar: huésped no verificado", () => {
    consumo.datos = { incluidas: 20, suscritasUsadas: 20, suplementarias: 0 };
    render(<ResumenDeRentaCorta unidadId="u" onVerPlan={() => {}} onConfigurar={() => {}} />);
    expect(screen.getByText("Huésped no verificado")).toBeTruthy();
    expect(screen.getByText("Este mes te quedan 0 verificaciones de antecedentes")).toBeTruthy();
  });

  it("mientras no llega el consumo no inventa un número ni avisa", () => {
    consumo.datos = null;
    render(<ResumenDeRentaCorta unidadId="u" onVerPlan={() => {}} onConfigurar={() => {}} />);
    expect(screen.getByText("Lo que te queda, lo usado y comprar extras")).toBeTruthy();
    expect(screen.queryByText(/te quedan \d/)).toBeNull();
    expect(screen.queryByText("Huésped no verificado")).toBeNull();
  });
});
