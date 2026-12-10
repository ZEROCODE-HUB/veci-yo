import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TorresTab } from "./TorresTab";

vi.mock("@/shared/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/hooks")>()),
  useParametrosDeLaBase: () => ({ listo: true, error: null, numero: () => 500 }),
}));

/**
 * La tarjeta de la torre cuenta lo que de verdad existe (10/12/2026): garitas,
 * niveles y cocheras creadas. Las cifras tecleadas --sótanos, entradas-- se
 * fueron porque nada las obligaba a coincidir con lo creado.
 */
const TORRE = {
  uuid: "t1",
  id: 1,
  numero: 1,
  nombre: "Torre A",
  garitaIds: ["g1", "g2"],
  nivelIds: ["n1"],
  // Lo que alguien tecleó alguna vez: ya no se enseña ni se lee.
  sotanos: "9",
  entradasVehiculares: "9",
} as never;

describe("la tarjeta de una torre", () => {
  it("cuenta garitas, niveles y cocheras reales", () => {
    render(
      <TorresTab
        towers={[TORRE]}
        unidades={[{ torreNumero: 1 }, { torreNumero: 1 }]}
        estacionamientos={[
          { codigo: "a", torreId: "t1", tipo: "privado" },
          { codigo: "b", torreId: "t1", tipo: "visitante" },
          { codigo: "c", torreId: "t1", tipo: "visitante" },
          { codigo: "d", torreId: "t2", tipo: "visitante" },
        ]}
        garitas={[]}
        niveles={[]}
        onSelect={vi.fn()}
        onCreate={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    const texto = document.body.textContent ?? "";
    expect(texto).toContain("Garitas: 2");
    expect(texto).toContain("Niveles: 1");
    expect(texto).toContain("Cocheras V. creadas: 2");
    expect(texto).toContain("Coch. priv. creadas: 1");
    expect(texto).not.toContain("Sótanos");
    expect(texto).not.toContain("Ent. veh.");
  });
});

/**
 * Lo que cuadra sin pantalla aparte (10/12/2026): una torre sin garita lo
 * dice en su tarjeta, y una torre nueva ya viene enlazada con lo que atiende
 * a todo el edificio.
 */
describe("las torres y sus enlaces", () => {
  const GARITAS = [
    { uuid: "g-principal", nombre: "Principal", tipo: "entrada_principal" },
    { uuid: "g-vehicular", nombre: "Barrera", tipo: "acceso_vehicular" },
    { uuid: "g-torre", nombre: "Garita torre A", tipo: "garita_torre" },
  ];
  const NIVELES = [
    { uuid: "n-suelto", nombre: "Sótano libre", nomenclatura: "S0", torreIds: [] },
    { uuid: "n-propio", nombre: "Sótano propio", nomenclatura: "S1", torreIds: ["t1"] },
    { uuid: "n-compartido", nombre: "Sótano común", nomenclatura: "S2", torreIds: ["t1", "t2"] },
  ];
  const montar = (towers: never[]) =>
    render(
      <TorresTab
        towers={towers}
        unidades={[]}
        estacionamientos={[]}
        garitas={GARITAS}
        niveles={NIVELES}
        onSelect={vi.fn()}
        onCreate={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

  it("una torre sin garita lleva «Sin garita»; la que tiene una, no", () => {
    const conGarita = { ...(TORRE as object), uuid: "t2", id: 2, numero: 2, nombre: "Torre B", garitaIds: ["g-principal"] } as never;
    const sinGarita = { ...(TORRE as object), garitaIds: [] } as never;
    montar([conGarita, sinGarita]);
    expect(screen.getAllByText("Sin garita")).toHaveLength(1);
  });

  it("una torre nueva viene con las garitas principal y vehicular y los niveles compartidos o sin torre marcados", async () => {
    montar([]);
    await userEvent.click(screen.getByText("+ Nueva torre"));
    const marcada = (titulo: string, nombre: string) =>
      screen.getByLabelText(`${titulo} ${nombre}`).getAttribute("aria-checked");
    expect(marcada("¿Qué garitas la atienden?", "Principal")).toBe("true");
    expect(marcada("¿Qué garitas la atienden?", "Barrera")).toBe("true");
    expect(marcada("¿Qué garitas la atienden?", "Garita torre A")).toBe("false");
    expect(marcada("¿Qué niveles o sótanos usa?", "Sótano libre (S0)")).toBe("true");
    expect(marcada("¿Qué niveles o sótanos usa?", "Sótano propio (S1)")).toBe("false");
    expect(marcada("¿Qué niveles o sótanos usa?", "Sótano común (S2)")).toBe("true");
  });
});
