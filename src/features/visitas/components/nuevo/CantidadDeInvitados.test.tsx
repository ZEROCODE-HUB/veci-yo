import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { textoCompleto } from "@/pruebas/texto";
import { CantidadDeInvitados } from "./CantidadDeInvitados";
import type { AltaDeVisita } from "./tipos";

/**
 * «Sé cuántas personas vienen» o «No sé cuántas personas vienen» (14/12/2026):
 * las dos opciones a la vista, y con «No sé» el aviso del máximo del
 * alojamiento.
 */
const parametros = { listo: true, numero: () => 10 } as never;

const montar = (fijarCuantos: boolean, aforo: number | null = 4) => {
  const setFijarCuantos = vi.fn();
  const alta = {
    tipoSeleccionado: "huesped-temporal",
    esGuardiaOAdmin: false,
    torre: "Torre 1",
    depto: "102",
    fijarCuantos,
    setFijarCuantos,
    aforoDelAlojamiento: aforo,
    cuantasPersonas: 1,
    cantidadMenores: 0,
    setPersonas: vi.fn(),
    setCantidadMenores: vi.fn(),
  } as unknown as AltaDeVisita;
  render(<CantidadDeInvitados alta={alta} parametros={parametros} />);
  return { setFijarCuantos };
};

describe("cuántas personas vienen a una estancia", () => {
  it("con «Sé cuántas» se ven las dos opciones y el contador", () => {
    montar(true);
    const [sabe, noSabe] = screen.getAllByRole("radio");
    expect(sabe.getAttribute("aria-checked")).toBe("true");
    expect(noSabe.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByLabelText("Personas: 1")).toBeDefined();
  });

  it("con «No sé» avisa del máximo del alojamiento y no pide el número", () => {
    montar(false, 4);
    expect(
      screen.getByText(
        textoCompleto(
          "El huésped lo dirá en su preregistro. Se permitirán como máximo 4 personas, lo que configuraste en tu alojamiento.",
        ),
      ),
    ).toBeDefined();
    expect(screen.queryByLabelText("Personas: 1")).toBeNull();
  });

  it("elegir una opción cambia la elección", () => {
    const { setFijarCuantos } = montar(true);
    fireEvent.click(screen.getByRole("radio", { name: "No sé cuántas personas vienen" }));
    expect(setFijarCuantos).toHaveBeenLastCalledWith(false);
  });
});
