import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TorreFormModal } from "./TorreFormModal";
import { emptyTower } from "../../types";

/*
  El tope de departamentos viene de la base por `useParametrosDeLaBase`, que
  pide la red. Se dobla con el valor de hoy (500): lo que se comprueba es lo
  que enseña el formulario.
*/
vi.mock("@/shared/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/hooks")>()),
  useParametrosDeLaBase: () => ({
    listo: true,
    error: null,
    numero: (clave: string) => {
      if (clave === "torre_viviendas_maximo") return 500;
      if (clave === "torre_viviendas_por_piso_maximo") return 20;
      throw new Error(`Falta ${clave}`);
    },
  }),
}));

/**
 * El alta de una torre (16/11/2026). El cliente: «pone 3 departamentos del
 * piso 5 al 7, ah entonces se van a crear 9».
 */
const GARITAS = [
  { uuid: "g1", nombre: "Garita principal" },
  { uuid: "g2", nombre: "Garita vehicular" },
];
const NIVELES = [{ uuid: "n1", nombre: "Sótano 1", nomenclatura: "S1" }];

function montar(onSave = vi.fn(), inicial = emptyTower) {
  render(
    <TorreFormModal
      visible
      editing={null}
      nextNumber={1}
      initial={inicial}
      garitas={GARITAS}
      niveles={NIVELES}
      onClose={() => {}}
      onSave={onSave}
    />,
  );
  return onSave;
}

async function escribirPisos() {
  await userEvent.type(screen.getByPlaceholderText("5"), "5");
  await userEvent.type(screen.getByPlaceholderText("7"), "7");
  await userEvent.type(screen.getByPlaceholderText("3"), "3");
}

describe("el alta de una torre", () => {
  it("enseña cuántos departamentos se van a crear y cuáles", async () => {
    montar();
    await escribirPisos();
    expect(
      screen.getByText(
        "Se crearán 9 departamentos: pisos 5 a 7, 3 por piso (501–503, 601–603, 701–703)",
      ),
    ).toBeDefined();
    // Y el aviso fijo para los pisos distintos.
    expect(screen.getByText(/Si algún piso tiene una cantidad distinta/)).toBeDefined();
  });

  it("con letras: 5A a 7C", async () => {
    montar();
    await escribirPisos();
    await userEvent.click(screen.getByLabelText(/Numeración/));
    await userEvent.click(await screen.findByText("5A, 5B, 5C… (piso y letra)"));
    expect(screen.getByText(/\(5A–5C, 6A–6C, 7A–7C\)/)).toBeDefined();
  });

  it("no pide sótanos, cocheras ni entradas tecleadas: se cuentan de lo creado (10/12/2026)", () => {
    montar();
    expect(screen.queryByText(/Sótanos/)).toBeNull();
    expect(screen.queryByText(/Cocheras/)).toBeNull();
    expect(screen.queryByText(/Entradas/)).toBeNull();
    expect(screen.queryAllByLabelText(/Privados/)).toHaveLength(0);
  });

  it("el piso 0 (mezanine) se puede: la vista previa lo dice y no pide un mínimo de 1", async () => {
    montar();
    await userEvent.type(screen.getByPlaceholderText("5"), "0");
    await userEvent.type(screen.getByPlaceholderText("7"), "2");
    await userEvent.type(screen.getByPlaceholderText("3"), "2");
    expect(
      screen.getByText("Se crearán 6 departamentos: pisos 0 (mezanine) a 2, 2 por piso (001–002, 101–102, 201–202)"),
    ).toBeDefined();
    expect(screen.getByText(/Escribe 0 si los departamentos empiezan en el mezanine/)).toBeDefined();
  });

  it("pregunta con qué garitas y niveles se enlaza, y marca las garitas que le pasan", () => {
    montar(vi.fn(), { ...emptyTower, garitaIds: ["g1", "g2"] });
    expect(screen.getByText("¿Qué garitas la atienden?")).toBeDefined();
    expect(screen.getByText("¿Qué niveles de estacionamiento usa?")).toBeDefined();
    const garitas = screen
      .getAllByRole("checkbox")
      .filter((c) => c.getAttribute("aria-label")?.startsWith("¿Qué garitas la atienden?"))
      .map((c) => c.getAttribute("aria-checked"));
    expect(garitas).toEqual(["true", "true"]);
  });

  it("dice el tope por piso y no deja pasarlo", async () => {
    montar();
    expect(screen.getByText("Hasta 20 departamentos por piso.")).toBeDefined();
    await userEvent.type(screen.getByPlaceholderText("5"), "5");
    await userEvent.type(screen.getByPlaceholderText("7"), "7");
    await userEvent.type(screen.getByPlaceholderText("3"), "21");
    expect(screen.getByText("Caben 20 departamentos por piso como mucho.")).toBeDefined();
  });

  it("y al guardar manda lo mismo que enseñó", async () => {
    const onSave = montar();
    await userEvent.type(screen.getByPlaceholderText("Ej: Torre A"), "Torre Norte");
    await escribirPisos();
    await userEvent.click(screen.getByLabelText("¿Qué garitas la atienden? Garita vehicular"));
    await userEvent.click(screen.getByLabelText("¿Qué niveles de estacionamiento usa? Sótano 1 (S1)"));
    await userEvent.click(screen.getByText("Crear torre"));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][1].garitaIds).toEqual(["g2"]);
    expect(onSave.mock.calls[0][1].nivelIds).toEqual(["n1"]);
    expect(onSave.mock.calls[0][1].departamentos).toEqual({
      desde: "5",
      hasta: "7",
      porPiso: "3",
      numeracion: "numero",
      prefijo: "",
    });
  });
});
