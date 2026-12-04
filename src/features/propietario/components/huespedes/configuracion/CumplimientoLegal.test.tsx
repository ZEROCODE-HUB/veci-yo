import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { textoCompleto } from "@/pruebas/texto";
import { CumplimientoLegal } from "./CumplimientoLegal";
import type { RentaCorta } from "./tipos";

/*
  La tarjeta de la TRA pregunta si el envío real está encendido en todo
  Veciyo, que sale de los parámetros de la base. Aquí no importa: apagado.
*/
vi.mock("../../../hooks/useEnvioRealDeLaTra", () => ({ useEnvioRealDeLaTra: () => false }));

/**
 * «Cumplimiento legal» en la configuración de la renta corta.
 *
 * La conexión con la TRA del MinCIT salía en un edificio de Perú y dejaba
 * guardar el token (04/12/2026). Si la vivienda reporta lo dice la base
 * (`reportaTraYSire`, de `lo_que_trae_la_renta_corta`); aquí, las dos mitades.
 */
const renta = (reportaTraYSire: boolean) =>
  ({
    legal: { rnt: "", venceEn: null },
    setLegal: () => {},
    reportaTraYSire,
    cargaDeLaTra: { cargando: false },
    estadoTra: { tieneToken: false, armado: false, error: null },
    guardarTokenTra: () => {},
    guardandoTokenTra: false,
    armarTra: () => {},
    armandoTra: false,
  }) as unknown as RentaCorta;

describe("la TRA en «Cumplimiento legal»", () => {
  it("en Colombia se puede conectar", () => {
    render(<CumplimientoLegal renta={renta(true)} esDueno />);
    expect(screen.getByText(textoCompleto("Reporte de huéspedes a la TRA (MinCIT)"))).toBeDefined();
    expect(screen.getByPlaceholderText(/Pegá aquí el token/)).toBeDefined();
  });

  it("fuera de Colombia no sale, y el RNT sí", () => {
    render(<CumplimientoLegal renta={renta(false)} esDueno />);
    expect(screen.queryAllByText(textoCompleto(/\bTRA\b/))).toHaveLength(0);
    expect(screen.queryByPlaceholderText(/Pegá aquí el token/)).toBeNull();
    expect(screen.getByText(textoCompleto("Cumplimiento legal"))).toBeDefined();
  });
});
