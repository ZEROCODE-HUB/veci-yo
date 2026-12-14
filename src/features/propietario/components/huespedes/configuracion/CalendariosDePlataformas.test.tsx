import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { textoCompleto } from "@/pruebas/texto";
import { CalendariosDePlataformas } from "./CalendariosDePlataformas";
import type { RentaCorta } from "./tipos";

/**
 * El iCal del PMS (14/12/2026): Mijael pidió dónde pegarlo. Va en la
 * plataforma «otra», que antes solo salía con un enlace ya guardado.
 */
const renta = (setEnlaces = vi.fn()) =>
  ({
    enlaces: { airbnb: "", booking: "", otra: "" },
    setEnlaces,
    calendario: { de: () => undefined, conectado: false, sincronizando: false },
    sincronizar: { mutate: () => {} },
  }) as unknown as RentaCorta;

describe("los calendarios de la renta corta", () => {
  it("el del PMS sale aunque no haya nada guardado, y se escribe en «otra»", () => {
    const setEnlaces = vi.fn();
    render(<CalendariosDePlataformas renta={renta(setEnlaces)} />);
    expect(screen.getByText(textoCompleto("Enlace de iCal de tu PMS u otra plataforma"))).toBeDefined();

    const campos = screen.getAllByRole("textbox");
    expect(campos).toHaveLength(3);
    fireEvent.change(campos[2], { target: { value: "https://pms.test/ical" } });
    expect(setEnlaces).toHaveBeenLastCalledWith({ airbnb: "", booking: "", otra: "https://pms.test/ical" });
  });
});
