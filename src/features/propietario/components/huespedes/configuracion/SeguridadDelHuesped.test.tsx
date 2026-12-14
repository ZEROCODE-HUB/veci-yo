import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { textoCompleto } from "@/pruebas/texto";
import { SIN_EQUIPAMIENTO } from "@/shared/utils";
vi.mock("@/shared/hooks/useLista", () => import("@/pruebas/listasDeLaBase"));

import { SeguridadDelHuesped } from "./SeguridadDelHuesped";
import type { RentaCorta } from "./tipos";

/** «Seguridad del huésped» (14/12/2026): antes «Confianza del departamento», tres casillas. */
const renta = { cumplimiento: { ...SIN_EQUIPAMIENTO, camaraExterior: true }, setCumplimiento: vi.fn() } as unknown as RentaCorta;

describe("Seguridad del huésped", () => {
  it("lleva el nombre nuevo y los siete equipos", () => {
    render(<SeguridadDelHuesped renta={renta} />);
    expect(screen.getByText(textoCompleto("Seguridad del huésped"))).toBeDefined();
    expect(screen.queryByText(textoCompleto("Confianza del departamento"))).toBeNull();
    for (const equipo of [
      "Cámara de seguridad exterior",
      "Monitor de decibeles de ruido activo",
      "Detector de monóxido de carbono",
      "Detector de humo",
      "Señalética de no fumar",
      "Dispositivos de detección de fugas de agua",
      "Dispositivos de detección de fugas de gas",
    ]) {
      expect(screen.getByText(textoCompleto(equipo)), equipo).toBeDefined();
    }
    const interruptores = screen.getAllByRole("switch");
    expect(interruptores).toHaveLength(7);
    expect(interruptores[0].getAttribute("aria-checked")).toBe("true");
    expect(interruptores[1].getAttribute("aria-checked")).toBe("false");
  });
});
