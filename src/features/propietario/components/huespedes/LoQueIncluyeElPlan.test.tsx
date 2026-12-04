import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LoQueIncluyeElPlan } from "./LoQueIncluyeElPlan";

const antecedentes = { alMes: 20, paquete: 10, precio: 10, moneda: "USD" };

/**
 * Lo que trae el plan, en el modal de suscripción y en «Mi plan de renta
 * corta». Desde el 03/12/2026 solo los antecedentes tienen cupo: TRA y SIRE
 * son ilimitados y no se cuentan.
 */
describe("LoQueIncluyeElPlan", () => {
  it("en Colombia: antecedentes del mes y TRA y SIRE ilimitados, sin cupo", () => {
    render(<LoQueIncluyeElPlan plan={{ antecedentes, traYSireIlimitados: true }} estado={{ cargando: false }} />);
    expect(screen.getByText("Tu plan incluye cada mes")).toBeTruthy();
    expect(screen.getByText("Verificación de antecedentes")).toBeTruthy();
    expect(screen.getByText("20 al mes")).toBeTruthy();
    expect(screen.getByText("Reportes TRA y SIRE ilimitados")).toBeTruthy();
    expect(screen.queryByText(/TRA.*al mes|SIRE.*al mes/)).toBeNull();
  });

  it("fuera de Colombia, sin TRA ni SIRE", () => {
    render(<LoQueIncluyeElPlan plan={{ antecedentes, traYSireIlimitados: false }} estado={{ cargando: false }} />);
    expect(screen.getByText("Verificación de antecedentes")).toBeTruthy();
    expect(screen.queryByText(/TRA|SIRE/)).toBeNull();
  });
});
