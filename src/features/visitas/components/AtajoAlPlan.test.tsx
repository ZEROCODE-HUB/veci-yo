import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AtajoAlPlan } from "./AtajoAlPlan";

const consumo: { datos: { incluidas: number; suscritasUsadas: number; suplementarias: number } | null } = {
  datos: { incluidas: 20, suscritasUsadas: 5, suplementarias: 10 },
};
vi.mock("../hooks/useConsumoVerificaciones", () => ({
  useConsumoVerificaciones: () => consumo,
}));

/**
 * El atajo al plan (Visitas › Huéspedes y al crear un huésped temporal). Desde
 * el 03/12/2026 solo cuenta antecedentes: TRA y SIRE no tienen límite.
 */
describe("AtajoAlPlan", () => {
  it("dice cuántas verificaciones quedan, contando las extra, y nada de TRA ni SIRE", () => {
    consumo.datos = { incluidas: 20, suscritasUsadas: 5, suplementarias: 10 };
    const ir = vi.fn();
    render(<AtajoAlPlan unidadId="u" onPress={ir} />);
    expect(screen.getByText("Este mes te quedan 25 verificaciones de antecedentes")).toBeTruthy();
    expect(screen.queryByText(/TRA|SIRE/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mi plan de renta corta" }));
    expect(ir).toHaveBeenCalledTimes(1);
  });

  it("mientras no llega el consumo no inventa un número", () => {
    consumo.datos = null;
    render(<AtajoAlPlan unidadId="u" onPress={() => {}} />);
    expect(screen.getByText("Lo que te queda, lo usado y comprar extras")).toBeTruthy();
    expect(screen.queryByText(/te quedan \d/)).toBeNull();
  });
});
