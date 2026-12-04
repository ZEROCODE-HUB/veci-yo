import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Invitado, VisitaItem } from "@/shared/types";
import { textoCompleto } from "@/pruebas/texto";
import { ReservaAdministradorDetail } from "./ReservaAdministradorDetail";

/**
 * Una estancia vista por la administración o un vecino: solo mira.
 *
 * La TRA y el SIRE son trámites de Colombia (04/12/2026). En un edificio de
 * Perú salían igual los dos pasos de TRA/SIRE, pendientes para siempre, y la
 * etiqueta «TRA/SIRE pendiente». Si la vivienda reporta lo dice la base.
 */
const huesped: Invitado = {
  uuid: "i1",
  nombre: "Carlos Rojas",
  llego: true,
  timeline: { preregistroEnviado: true },
};

const visita = {
  uuid: "v1",
  id: 1,
  nombre: "Reserva de Carlos Rojas",
  tipo: "huesped-temporal",
  depto: "101",
  invitados: [huesped],
  estado: "Ingresado",
} as unknown as VisitaItem;

const pintar = (reportaTraYSire: boolean) =>
  render(<ReservaAdministradorDetail item={visita} onBack={() => {}} reportaTraYSire={reportaTraYSire} />);

const deLaTra = [
  "Ingreso al edificio (TRA/SIRE entrada)",
  "Salida del edificio (TRA/SIRE salida)",
  "TRA/SIRE pendiente",
];

describe("la TRA y el SIRE en el detalle de la administración", () => {
  it("en Colombia se enseñan", () => {
    pintar(true);
    for (const texto of deLaTra) {
      expect(screen.getByText(textoCompleto(texto))).toBeDefined();
    }
  });

  it("fuera de Colombia no, y el resto del registro sí", () => {
    pintar(false);
    for (const texto of deLaTra) {
      expect(screen.queryByText(textoCompleto(texto))).toBeNull();
    }
    expect(screen.queryAllByText(textoCompleto(/\bTRA\b|\bSIRE\b/))).toHaveLength(0);
    expect(screen.getByText(textoCompleto("Verificación superada"))).toBeDefined();
  });
});
