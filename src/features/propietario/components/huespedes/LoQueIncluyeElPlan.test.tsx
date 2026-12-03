import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LoQueIncluyeElPlan } from "./LoQueIncluyeElPlan";

const cupo = (alMes: number) => ({ alMes, paquete: 10, precio: 10, moneda: "USD" });

/**
 * Lo que trae el plan, en el modal de suscripción (03/12/2026). Antes se
 * pagaba sin ver los cupos de antecedentes, TRA y SIRE.
 */
describe("LoQueIncluyeElPlan", () => {
  it("en Colombia dice antecedentes, TRA y SIRE del mes", () => {
    render(
      <LoQueIncluyeElPlan
        plan={{ antecedentes: cupo(20), tra: cupo(15), sire: cupo(5) }}
        estado={{ cargando: false }}
      />,
    );
    expect(screen.getByText("Tu plan incluye cada mes")).toBeTruthy();
    expect(screen.getByText("Verificación de antecedentes")).toBeTruthy();
    expect(screen.getByText("20 al mes")).toBeTruthy();
    expect(screen.getByText("Reportes a la TRA")).toBeTruthy();
    expect(screen.getByText("15 al mes")).toBeTruthy();
    expect(screen.getByText("Reportes al SIRE")).toBeTruthy();
    expect(screen.getByText("5 al mes")).toBeTruthy();
  });

  it("fuera de Colombia, sin TRA ni SIRE", () => {
    render(
      <LoQueIncluyeElPlan plan={{ antecedentes: cupo(20), tra: null, sire: null }} estado={{ cargando: false }} />,
    );
    expect(screen.getByText("Verificación de antecedentes")).toBeTruthy();
    expect(screen.queryByText("Reportes a la TRA")).toBeNull();
    expect(screen.queryByText("Reportes al SIRE")).toBeNull();
  });
});
