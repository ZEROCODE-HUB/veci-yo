import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Unidad } from "@/stores/admin-store";
import { useSeleccionDeViviendas } from "@/features/directorio/hooks/useSeleccionDeViviendas";
import { CabeceraDeSeleccion } from "@/features/directorio/components/CabeceraDeSeleccion";
import type { ResultadoDelBorrado } from "../../services/arquitectura.repo";
import { EliminarEnBloque } from "./EliminarEnBloque";
import { FilaDeDepartamento } from "./FilaDeDepartamento";

/**
 * Eliminar varios departamentos de una torre (22/12/2026, FigJam #9). Lo que
 * se mira es lo que se ve: las casillas, la cuenta del botón, la pregunta con
 * cuántos, y el resultado con el porqué de cada grupo. Qué se borra y qué no
 * lo decide la base (`eliminar-viviendas-en-bloque.test.ts`); aquí se dobla.
 */
const unidad = (codigo: string): Unidad =>
  ({ id: Number(codigo), uuid: `u-${codigo}`, codigo, piso: 1, torreNumero: 1, estado: "disponible" }) as Unidad;
const UNIDADES = [unidad("101"), unidad("102"), unidad("103")];

function Torre({
  onEliminar,
  onEliminarTorre = vi.fn(async () => true),
}: {
  onEliminar: (ids: string[]) => Promise<ResultadoDelBorrado | null>;
  onEliminarTorre?: () => Promise<boolean>;
}) {
  const seleccion = useSeleccionDeViviendas(UNIDADES, "c1");
  return (
    <>
      <CabeceraDeSeleccion seleccion={seleccion} total={UNIDADES.length} />
      {UNIDADES.map((u) => (
        <FilaDeDepartamento
          key={u.id}
          titulo={`Departamento ${u.codigo}`}
          onEditar={vi.fn()}
          onVerDetalle={vi.fn()}
          onEliminar={vi.fn()}
          marcada={seleccion.activa ? seleccion.estaMarcada(u) : undefined}
          onAlternar={() => seleccion.alternar(u)}
        />
      ))}
      <EliminarEnBloque
        seleccion={seleccion}
        nombreDeLaTorre="Torre A"
        totalEnLaTorre={UNIDADES.length}
        onEliminar={onEliminar}
        onEliminarTorre={onEliminarTorre}
      />
    </>
  );
}

const casilla = (codigo: string) => screen.getByRole("checkbox", { name: `Departamento ${codigo}` });

describe("eliminar departamentos en bloque", () => {
  it("sin seleccionar no hay casillas ni botón de eliminar", () => {
    render(<Torre onEliminar={vi.fn()} />);
    expect(screen.queryAllByRole("checkbox")).toEqual([]);
    expect(screen.queryByText(/^Eliminar \(/)).toBeNull();
  });

  it("marca uno, cuenta, pregunta con cuántos y dice qué pasó con cada grupo", async () => {
    const onEliminar = vi.fn(async () => ({ borradas: 1, ocultas: 1, conResidentes: [] }));
    render(<Torre onEliminar={onEliminar} />);
    fireEvent.click(screen.getByText("Seleccionar"));
    expect(screen.getByText("Eliminar (0)")).toBeDefined();

    fireEvent.click(casilla("101"));
    fireEvent.click(casilla("103"));
    expect(casilla("101").getAttribute("aria-checked")).toBe("true");
    expect(casilla("102").getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByText("Eliminar (2)"));

    expect(screen.getByText("¿Eliminar 2 departamentos de Torre A?")).toBeDefined();
    fireEvent.click(screen.getByText("Eliminar 2 departamentos"));

    await waitFor(() => expect(onEliminar).toHaveBeenCalledWith(["u-101", "u-103"]));
    expect(await screen.findByText(/^Se eliminó 1 departamento/)).toBeDefined();
    expect(screen.getByText(/^1 departamento se ocultó en vez de borrarse/)).toBeDefined();
    // Quedó uno: no ofrece eliminar la torre.
    expect(screen.queryByText("Eliminar también Torre A")).toBeNull();
  });

  it("con todos eliminados ofrece eliminar la torre", async () => {
    const onEliminarTorre = vi.fn(async () => true);
    render(<Torre onEliminar={vi.fn(async () => ({ borradas: 3, ocultas: 0, conResidentes: [] }))} onEliminarTorre={onEliminarTorre} />);
    fireEvent.click(screen.getByText("Seleccionar"));
    fireEvent.click(screen.getByText("Seleccionar todos (3)"));
    fireEvent.click(screen.getByText("Eliminar (3)"));
    fireEvent.click(screen.getByText("Eliminar 3 departamentos"));

    expect(await screen.findByText("Torre A quedó sin departamentos.")).toBeDefined();
    fireEvent.click(screen.getByText("Eliminar también Torre A"));
    await waitFor(() => expect(onEliminarTorre).toHaveBeenCalledTimes(1));
  });

  it("si alguno tiene residentes, lo nombra y no ofrece eliminar la torre", async () => {
    render(<Torre onEliminar={vi.fn(async () => ({ borradas: 2, ocultas: 0, conResidentes: ["102"] }))} />);
    fireEvent.click(screen.getByText("Seleccionar"));
    fireEvent.click(screen.getByText("Seleccionar todos (3)"));
    fireEvent.click(screen.getByText("Eliminar (3)"));
    fireEvent.click(screen.getByText("Eliminar 3 departamentos"));

    expect(await screen.findByText("No se eliminó 102 porque tiene residentes. Dalos de baja primero.")).toBeDefined();
    expect(screen.queryByText("Eliminar también Torre A")).toBeNull();
  });

  it("si la base falla, la pregunta se queda abierta", async () => {
    render(<Torre onEliminar={vi.fn(async () => null)} />);
    fireEvent.click(screen.getByText("Seleccionar"));
    fireEvent.click(casilla("101"));
    fireEvent.click(screen.getByText("Eliminar (1)"));
    fireEvent.click(screen.getByText("Eliminar 1 departamento"));
    await waitFor(() => expect(screen.getByText("¿Eliminar 1 departamento de Torre A?")).toBeDefined());
    expect(screen.queryByText("Resultado")).toBeNull();
  });
});
