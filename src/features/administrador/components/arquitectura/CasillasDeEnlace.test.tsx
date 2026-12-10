import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CasillasDeEnlace } from "./CasillasDeEnlace";

const OPCIONES = [
  { id: "t1", etiqueta: "Torre A" },
  { id: "t2", etiqueta: "Torre B" },
];

/**
 * Las casillas de un enlace muchos-a-muchos (10/12/2026): «¿Qué torres usan
 * este nivel?». Una casilla que se ve marcada y no lo está en el dato es
 * justo el defecto de este proyecto, así que se comprueba **lo que se ve** y
 * **lo que se manda** juntos.
 */
describe("las casillas de enlace", () => {
  it("enseña la pregunta y una casilla por opción, marcadas las que ya están", () => {
    render(
      <CasillasDeEnlace titulo="¿Qué torres atiende?" opciones={OPCIONES} valor={["t2"]} onChange={vi.fn()} vacio="nada" />,
    );
    expect(screen.getByText("¿Qué torres atiende?")).toBeDefined();
    const marcadas = screen
      .getAllByRole("checkbox")
      .map((c) => [c.getAttribute("aria-label"), c.getAttribute("aria-checked")]);
    expect(marcadas).toEqual([
      ["¿Qué torres atiende? Torre A", "false"],
      ["¿Qué torres atiende? Torre B", "true"],
    ]);
  });

  it("marcar agrega y desmarcar quita, sin tocar las demás", async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <CasillasDeEnlace titulo="T" opciones={OPCIONES} valor={["t2"]} onChange={onChange} vacio="nada" />,
    );
    await userEvent.click(screen.getByLabelText("T Torre A"));
    expect(onChange).toHaveBeenLastCalledWith(["t2", "t1"]);

    rerender(<CasillasDeEnlace titulo="T" opciones={OPCIONES} valor={["t1", "t2"]} onChange={onChange} vacio="nada" />);
    await userEvent.click(screen.getByLabelText("T Torre B"));
    expect(onChange).toHaveBeenLastCalledWith(["t1"]);
  });

  it("sin nada que marcar lo dice y ofrece ir a crearlo", async () => {
    const onCrear = vi.fn();
    render(
      <CasillasDeEnlace
        titulo="T"
        opciones={[]}
        valor={[]}
        onChange={vi.fn()}
        vacio="Todavía no hay torres."
        textoDeCrear="Ir a crear torres"
        onCrear={onCrear}
      />,
    );
    expect(screen.getByText("Todavía no hay torres.")).toBeDefined();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    await userEvent.click(screen.getByText("Ir a crear torres"));
    expect(onCrear).toHaveBeenCalledTimes(1);
  });
});
