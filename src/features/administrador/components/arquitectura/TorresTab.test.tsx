import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TorresTab } from "./TorresTab";

vi.mock("@/shared/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/hooks")>()),
  useParametrosDeLaBase: () => ({ listo: true, error: null, numero: () => 500 }),
}));

/**
 * La ficha de una torre enseña solo lo que existe (10/12/2026, pedido de
 * Mijael): pisos, departamentos, garitas por su nombre, estacionamientos
 * creados y niveles. Nunca una línea con «-» o vacía, y los textos que alguien
 * tecleó al dar de alta la torre ya no salen.
 */
const TORRE = {
  uuid: "t1",
  id: 1,
  numero: 1,
  nombre: "Torre A",
  garitaIds: ["g1", "g2"],
  nivelIds: ["n1"],
  // Lo que alguien tecleó alguna vez: ya no se enseña ni se lee.
  pisos: "9",
  depto: "40",
  penthouse: "2",
  almacenPrivados: "7",
  ubicacionParkingVisitas: "Frente a la reja",
  sotanos: "9",
  entradasVehiculares: "9",
} as never;

const GARITAS_DE_LA_TORRE = [
  { uuid: "g1", nombre: "Garita principal", tipo: "entrada_principal" },
  { uuid: "g2", nombre: "Vehicular", tipo: "acceso_vehicular" },
];
const NIVELES_DE_LA_TORRE = [
  { uuid: "n1", nombre: "Sótano 1", nomenclatura: "S1", torreIds: ["t1"] },
];

describe("la ficha de una torre", () => {
  const montar = (props: Partial<React.ComponentProps<typeof TorresTab>> = {}) =>
    render(
      <TorresTab
        towers={[TORRE]}
        unidades={[
          { torreNumero: 1, piso: 0 },
          { torreNumero: 1, piso: 1 },
          { torreNumero: 1, piso: 12 },
          { torreNumero: 2, piso: 30 },
        ]}
        estacionamientos={[
          { codigo: "a", torreId: "t1", tipo: "privado" },
          { codigo: "b", torreId: "t1", tipo: "visitante" },
          { codigo: "c", torreId: "t1", tipo: "visitante" },
          { codigo: "d", torreId: "t2", tipo: "visitante" },
        ]}
        garitas={GARITAS_DE_LA_TORRE}
        niveles={NIVELES_DE_LA_TORRE}
        onSelect={vi.fn()}
        onCreate={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
        {...props}
      />,
    );

  it("dice los pisos con su rango, los departamentos, las garitas por nombre, los estacionamientos y los niveles", () => {
    montar();
    const texto = document.body.textContent ?? "";
    expect(texto).toContain("Torre A");
    expect(texto).toContain("Pisos: 0 a 12");
    expect(texto).toContain("Departamentos: 3");
    expect(texto).toContain("Garitas: Garita principal, Vehicular");
    expect(texto).toContain("Estacionamientos: 1 privado · 2 de visita");
    expect(texto).toContain("Niveles de estacionamiento: Sótano 1");
  });

  it("no enseña los textos tecleados viejos ni penthouse ni almacén", () => {
    montar();
    const texto = document.body.textContent ?? "";
    for (const viejo of ["Penthouse", "Almacén", "Dptos", "Estac. visita", "Frente a la reja", "Cocheras V.", "Coch. priv.", "Viviendas:"]) {
      expect(texto).not.toContain(viejo);
    }
  });

  it("una torre sin datos solo lleva su nombre: ninguna línea vacía ni con «-»", () => {
    const vacia = { uuid: "t9", id: 9, numero: 9, nombre: "Torre vacía", garitaIds: [], nivelIds: [] } as never;
    montar({ towers: [vacia], unidades: [], estacionamientos: [] });
    const texto = document.body.textContent ?? "";
    expect(texto).toContain("Torre vacía");
    expect(texto).toContain("Sin garita");
    expect(texto).not.toMatch(/: ?-/);
    for (const etiqueta of ["Pisos", "Departamentos", "Garitas", "Estacionamientos", "Niveles de estacionamiento"]) {
      expect(texto).not.toContain(`${etiqueta}:`);
    }
  });

  it("sin viviendas usa los pisos declarados, y sin plazas no pone la línea de estacionamientos", () => {
    montar({ unidades: [], estacionamientos: [] });
    const texto = document.body.textContent ?? "";
    expect(texto).toContain("Pisos: 9");
    expect(texto).not.toContain("Departamentos:");
    expect(texto).not.toContain("Estacionamientos:");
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
    expect(marcada("¿Qué niveles de estacionamiento usa?", "Sótano libre (S0)")).toBe("true");
    expect(marcada("¿Qué niveles de estacionamiento usa?", "Sótano propio (S1)")).toBe("false");
    expect(marcada("¿Qué niveles de estacionamiento usa?", "Sótano común (S2)")).toBe("true");
  });
});

/**
 * Eliminar una torre (22/12/2026, FigJam #9): la base no deja borrar una
 * torre con departamentos, y la ventana decía que «dejan de aparecer… pero no
 * se borran». Ahora dice la verdad y lleva a los departamentos.
 */
describe("eliminar una torre", () => {
  const abrirEliminar = async (unidades: Array<{ torreNumero: number; piso: number }>, onSelect = vi.fn(), onDelete = vi.fn()) => {
    render(
      <TorresTab
        towers={[TORRE]}
        unidades={unidades as never}
        estacionamientos={[]}
        garitas={GARITAS_DE_LA_TORRE as never}
        niveles={NIVELES_DE_LA_TORRE as never}
        onSelect={onSelect}
        onCreate={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={onDelete}
      />,
    );
    await userEvent.click(screen.getByLabelText("Opciones de Torre A"));
    await userEvent.click(screen.getByText("Eliminar"));
    return { onSelect, onDelete };
  };

  it("con departamentos dice que hay que eliminarlos primero y no ofrece «Eliminar»", async () => {
    const { onSelect, onDelete } = await abrirEliminar([{ torreNumero: 1, piso: 1 }, { torreNumero: 1, piso: 2 }]);
    expect(screen.getByText("Torre A tiene 2 departamentos.")).toBeDefined();
    expect(screen.getByText("Para eliminar la torre, primero elimina sus departamentos. Dentro de la torre, toca «Seleccionar» para elegirlos todos y eliminarlos de una vez.")).toBeDefined();
    expect(screen.queryByText(/no se borran/)).toBeNull();
    expect(screen.queryByText("Eliminar")).toBeNull();
    await userEvent.click(screen.getByText("Ver sus departamentos"));
    expect(onSelect).toHaveBeenCalledWith(TORRE);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("vacía pregunta y deja eliminarla", async () => {
    const { onDelete } = await abrirEliminar([{ torreNumero: 2, piso: 1 }]);
    expect(screen.getByText("¿Seguro que deseas eliminar Torre A?")).toBeDefined();
    await userEvent.click(screen.getByText("Eliminar"));
    expect(onDelete).toHaveBeenCalledWith(TORRE);
  });
});

it("la tarjeta de la torre dice que se puede tocar (22/12/2026, FigJam #5)", async () => {
  const onSelect = vi.fn();
  render(
    <TorresTab
      towers={[TORRE]}
      unidades={[]}
      estacionamientos={[]}
      garitas={GARITAS_DE_LA_TORRE as never}
      niveles={NIVELES_DE_LA_TORRE as never}
      onSelect={onSelect}
      onCreate={vi.fn()}
      onUpdate={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
  await userEvent.click(screen.getByText("Toca para ver departamentos, estacionamientos y depósitos"));
  expect(onSelect).toHaveBeenCalledWith(TORRE);
});
