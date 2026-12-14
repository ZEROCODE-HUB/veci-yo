import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PorteriaFormModal } from "./PorteriaFormModal";
import { porteriaToForm } from "../../types";

/**
 * El tipo de acceso de una portería.
 *
 * El enum tiene dos valores desde la primera migración --peatonal y vehicular--
 * y la pantalla creaba **todas** con el primero, escrito a fuego:
 * `createPorteria({ ...form, tipo: "entrada_principal" })`. El formulario no
 * ofrecía el campo y `acceso_vehicular` no aparecía en ningún sitio de la
 * aplicación.
 *
 * Doblemente muerto: ni se podía elegir ni lo leía nadie. Un edificio con
 * garaje no podía registrar su acceso vehicular, que es donde más falta hace
 * distinguir una portería de otra.
 */
describe("el formulario de una portería", () => {
  it("ofrece elegir el tipo de acceso", () => {
    render(
      <PorteriaFormModal
        visible
        editing={null}
        initial={porteriaToForm(null)}
        onClose={() => {}}
        onSave={vi.fn()}
      />,
    );

    expect(screen.getByText(/Tipo de acceso/)).toBeDefined();
    // Y arranca en peatonal, que es lo que tenían todas hasta ahora: el campo
    // nuevo no cambia lo que ya existe.
    expect(screen.getByText("Entrada peatonal")).toBeDefined();
  });

  it("y una portería vehicular se abre como tal", () => {
    /*
      El control positivo. Sin él, el caso de arriba pasaría igual con el
      selector pintado y el valor ignorado, que es exactamente la familia de
      defectos que esto corrige.
    */
    render(
      <PorteriaFormModal
        visible
        editing={{ id: 1, nombre: "Barrera", tipo: "acceso_vehicular" }}
        initial={porteriaToForm({
          id: 1,
          nombre: "Barrera",
          tipo: "acceso_vehicular",
        })}
        onClose={() => {}}
        onSave={vi.fn()}
      />,
    );

    expect(screen.getByText("Acceso vehicular")).toBeDefined();
  });
});

/**
 * Una garita atiende varias torres (10/12/2026). Antes solo la «garita de
 * torre» se ligaba, y a una sola.
 */
describe("las torres que atiende una garita", () => {
  const TORRES = [
    { uuid: "t1", numero: 1, nombre: "Torre A" },
    { uuid: "t2", numero: 2, nombre: "Torre B" },
  ];

  it("se marcan con casillas y se guardan todas, sea cual sea el tipo", async () => {
    const onSave = vi.fn();
    render(
      <PorteriaFormModal
        visible
        editing={null}
        initial={porteriaToForm(null)}
        torres={TORRES}
        onClose={() => {}}
        onSave={onSave}
      />,
    );
    expect(screen.getByText("¿Qué torres atiende?")).toBeDefined();
    await userEvent.type(screen.getByPlaceholderText("Ej: Principal"), "Principal");
    await userEvent.click(screen.getByLabelText("¿Qué torres atiende? Torre A"));
    await userEvent.click(screen.getByLabelText("¿Qué torres atiende? Torre B"));
    await userEvent.click(screen.getByText("Guardar"));
    expect(onSave.mock.calls[0][0].torreIds).toEqual(["t1", "t2"]);
  });

  it("se abre con las torres que ya atiende (control: no las pierde al editar)", () => {
    render(
      <PorteriaFormModal
        visible
        editing={{ id: 1, nombre: "Barrera", tipo: "acceso_vehicular" }}
        initial={porteriaToForm({ id: 1, nombre: "Barrera", tipo: "acceso_vehicular", torreIds: ["t2"] })}
        torres={TORRES}
        onClose={() => {}}
        onSave={vi.fn()}
      />,
    );
    const estados = screen.getAllByRole("checkbox").map((c) => c.getAttribute("aria-checked"));
    expect(estados).toEqual(["false", "true"]);
  });

  it("se puede crear sin ninguna torre: la garita va primero", async () => {
    const onSave = vi.fn();
    render(
      <PorteriaFormModal visible editing={null} initial={porteriaToForm(null)} torres={[]} onClose={() => {}} onSave={onSave} />,
    );
    expect(screen.getByText(/Todavía no hay torres/)).toBeDefined();
    await userEvent.type(screen.getByPlaceholderText("Ej: Principal"), "Principal");
    await userEvent.click(screen.getByText("Guardar"));
    expect(onSave.mock.calls[0][0].torreIds).toEqual([]);
  });
});

/**
 * Lo que ya cuadra viene marcado (10/12/2026): una garita principal o
 * vehicular atiende todas las torres; la de una torre, la que elijan.
 */
describe("las torres de una garita nueva", () => {
  const TORRES = [
    { uuid: "t1", numero: 1, nombre: "Torre A" },
    { uuid: "t2", numero: 2, nombre: "Torre B" },
  ];
  const marcadas = () => screen.getAllByRole("checkbox").map((c) => c.getAttribute("aria-checked"));
  const nueva = () => ({ ...porteriaToForm(null), torreIds: ["t1", "t2"] });

  it("al cambiar a «garita de torre» se desmarcan, y al volver a principal se marcan de nuevo", async () => {
    render(<PorteriaFormModal visible editing={null} initial={nueva()} torres={TORRES} onClose={() => {}} onSave={vi.fn()} />);
    expect(marcadas()).toEqual(["true", "true"]);
    await userEvent.click(screen.getByText("Entrada peatonal"));
    await userEvent.click(screen.getByText("Garita de torre"));
    expect(marcadas()).toEqual(["false", "false"]);
    await userEvent.click(screen.getByText("Garita de torre"));
    await userEvent.click(screen.getByText("Acceso vehicular"));
    expect(marcadas()).toEqual(["true", "true"]);
  });

  it("si ya se desmarcó una torre, cambiar el tipo no pisa esa decisión", async () => {
    render(<PorteriaFormModal visible editing={null} initial={nueva()} torres={TORRES} onClose={() => {}} onSave={vi.fn()} />);
    await userEvent.click(screen.getByLabelText("¿Qué torres atiende? Torre B"));
    await userEvent.click(screen.getByText("Entrada peatonal"));
    await userEvent.click(screen.getByText("Acceso vehicular"));
    expect(marcadas()).toEqual(["true", "false"]);
  });
});

/**
 * El tipo «Personalizado» (14/12/2026): la administración escribe qué acceso
 * es, y sin ese nombre no se guarda.
 */
describe("una garita de acceso personalizado", () => {
  it("pide el nombre del acceso y lo guarda", async () => {
    const onSave = vi.fn();
    render(<PorteriaFormModal visible editing={null} initial={porteriaToForm(null)} onClose={() => {}} onSave={onSave} />);
    expect(screen.queryByText(/¿Qué tipo de acceso es\?/)).toBeNull();
    await userEvent.type(screen.getByPlaceholderText("Ej: Principal"), "Servicio");
    await userEvent.click(screen.getByText("Entrada peatonal"));
    await userEvent.click(screen.getByText("Personalizado"));
    await userEvent.type(screen.getByPlaceholderText("Ej: Acceso de servicio"), "Acceso de proveedores");
    await userEvent.click(screen.getByText("Guardar"));
    expect(onSave.mock.calls[0][0]).toMatchObject({ tipo: "personalizado", tipoPersonalizado: "Acceso de proveedores" });
  });

  it("sin el nombre no se guarda (control: el campo sí manda)", async () => {
    const onSave = vi.fn();
    render(<PorteriaFormModal visible editing={null} initial={porteriaToForm(null)} onClose={() => {}} onSave={onSave} />);
    await userEvent.type(screen.getByPlaceholderText("Ej: Principal"), "Servicio");
    await userEvent.click(screen.getByText("Entrada peatonal"));
    await userEvent.click(screen.getByText("Personalizado"));
    await userEvent.click(screen.getByText("Guardar"));
    expect(await screen.findByText("Escribe qué tipo de acceso es")).toBeDefined();
    expect(onSave).not.toHaveBeenCalled();
  });
});
