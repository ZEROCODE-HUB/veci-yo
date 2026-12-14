import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MiPlanDeRentaCortaScreen } from "./MiPlanDeRentaCortaScreen";
import type { useMiPlanDeRentaCorta } from "../hooks/useMiPlanDeRentaCorta";

const navegar = vi.fn();
vi.mock("@/shared/hooks", async (original) => ({
  ...((await original()) as Record<string, unknown>),
  useNavegacion: () => ({ navigate: navegar }),
  usePagoSimulado: () => ({ urlDePago: "", pagoSimulado: true }),
  useParametrosDeLaBase: () => ({
    listo: true,
    numero: (clave: string) => {
      if (clave === "verificaciones_paquete_tamano") return 10;
      if (clave === "verificaciones_paquete_dias") return 90;
      throw new Error(`Parámetro sin doblar: ${clave}`);
    },
  }),
}));

const listo = { cargando: false, fallo: false, reintentar: () => {} };
const comprar = vi.fn(() => Promise.resolve());
let mi: ReturnType<typeof useMiPlanDeRentaCorta>;
vi.mock("../hooks/useMiPlanDeRentaCorta", () => ({ useMiPlanDeRentaCorta: () => mi }));
vi.mock("../hooks/usePeriodoDelPlan", () => ({ usePeriodoDelPlan: () => ({ dias: 20, sinCobro: true }) }));

function conPlan(tieneSuscripcion: boolean, traYSireIlimitados = true) {
  mi = {
    unidadId: "u",
    tieneSuscripcion,
    cargaDeLaSuscripcion: listo,
    plan: { antecedentes: { alMes: 20, paquete: 10, precio: 10, moneda: "USD" }, traYSireIlimitados },
    cargaDelPlan: listo,
    consumo: {
      datos: { incluidas: 20, suscritasUsadas: 3, suplementarias: 0, venceEn: "" },
      estado: listo,
      comprar,
      comprando: false,
    },
    historial: [
      { id: "v1", ejecutadaEn: "2026-12-03T15:00:00Z", huesped: "Ana Pérez", origen: "paquete_base", resultado: "aprobada" },
      { id: "v2", ejecutadaEn: "2026-12-02T15:00:00Z", huesped: "Luis Gil", origen: "paquete_complementario", resultado: "aprobada" },
      { id: "v3", ejecutadaEn: "2026-12-01T15:00:00Z", huesped: "Eva Sol", origen: "paquete_base", resultado: "error_proveedor" },
    ],
    cargaDelHistorial: listo,
  };
}

/**
 * «Mi plan de renta corta» (03/12/2026): el plan, separado de la
 * configuración. Solo las verificaciones tienen cupo y extras.
 */
describe("MiPlanDeRentaCortaScreen", () => {
  it("con renta corta: lo que queda, lo usado, comprar extras y TRA y SIRE ilimitados", () => {
    conPlan(true);
    render(<MiPlanDeRentaCortaScreen />);
    expect(screen.getByText("Lo que te queda este mes")).toBeTruthy();
    expect(screen.getByText("Prueba gratis: te quedan 20 días")).toBeTruthy();
    expect(screen.getByText("Te quedan 17 de 20")).toBeTruthy();
    expect(screen.getByText("Usaste 3 este mes")).toBeTruthy();
    expect(screen.getByText("Comprar 10 verificaciones extra")).toBeTruthy();
    expect(screen.getByText("Reportes TRA y SIRE ilimitados")).toBeTruthy();
    expect(screen.queryByText(/TRA disponibles|SIRE disponibles|TRA extra|SIRE extra/)).toBeNull();
    // Nada de la configuración: esa es otra pantalla.
    expect(screen.queryByText("Guardar configuración")).toBeNull();
  });

  it("fuera de Colombia no habla de TRA ni de SIRE", () => {
    conPlan(true, false);
    render(<MiPlanDeRentaCortaScreen />);
    expect(screen.queryByText(/TRA|SIRE/)).toBeNull();
  });

  it("sin renta corta enseña lo que traería y lleva a activarla", () => {
    conPlan(false);
    render(<MiPlanDeRentaCortaScreen />);
    expect(screen.getByText("Todavía no tienes la renta corta")).toBeTruthy();
    expect(screen.getByText("20 al mes")).toBeTruthy();
    expect(screen.queryByText("Comprar 10 verificaciones extra")).toBeNull();
    fireEvent.click(screen.getByText("Activar la renta corta"));
    expect(navegar).toHaveBeenCalledWith("HuespedesTemporales");
  });

  it("el historial dice de dónde se descontó cada una, cuándo se renueva y cómo comprar extras", () => {
    // 04/12/2026, el cliente.
    conPlan(true);
    render(<MiPlanDeRentaCortaScreen />);
    expect(screen.getByText("Historial de verificaciones")).toBeTruthy();
    expect(screen.getByText("Ana Pérez")).toBeTruthy();
    expect(screen.getByText("Plan mensual")).toBeTruthy();
    expect(screen.getByText("Extra")).toBeTruthy();
    expect(screen.getByText("No se descontó: la consulta falló")).toBeTruthy();
    expect(screen.getByText(/^Tu plan se renueva el 01\/\d{2}\/\d{4}\./)).toBeTruthy();
    expect(screen.getByText("Cómo comprar extras")).toBeTruthy();
  });
});
