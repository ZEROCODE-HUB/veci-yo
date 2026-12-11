import { describe, expect, it } from "vitest";
import { condominioDelRol, membresiaDelRol } from "./condominioDelRol";

// Camila (multirol): guardia en Pino —primera en la lista— y administradora en Roble.
const CONDOMINIOS = [
  { condominioId: "pino", rol: "guardia" },
  { condominioId: "roble", rol: "administrador" },
];
const UNIDADES = [
  { unidadId: "cedro-101", condominioId: "cedro" },
  { unidadId: "olivo-102", condominioId: "olivo" },
];

describe("el edificio del rol activo", () => {
  it("como administración, el que administra aunque no sea el primero", () => {
    expect(condominioDelRol("administrador", CONDOMINIOS, UNIDADES, undefined)).toBe("roble");
  });

  it("como portería, el de su puesto", () => {
    expect(condominioDelRol("guardia", [...CONDOMINIOS].reverse(), UNIDADES, undefined)).toBe("pino");
  });

  it("como vecina, el de la vivienda elegida arriba", () => {
    expect(condominioDelRol("inquilino-lider", CONDOMINIOS, UNIDADES, { unidadId: "olivo-102" })).toBe("olivo");
  });

  it("el coadministrador, si no administra", () => {
    expect(
      condominioDelRol("administrador", [{ condominioId: "x", rol: "guardia" }, { condominioId: "y", rol: "coadministrador" }], [], undefined),
    ).toBe("y");
  });
});

// Pedido del 11/12/2026: administradora de Roble y de Arce; elegir Roble arriba no hacía nada.
describe("con el mismo rol en dos edificios", () => {
  const DOS = [
    { condominioId: "pino", rol: "guardia" },
    { condominioId: "arce", rol: "administrador" },
    { condominioId: "roble", rol: "administrador" },
  ];

  it("trabaja en el que eligió arriba, no en el primero", () => {
    expect(condominioDelRol("administrador", DOS, [], undefined, "roble")).toBe("roble");
    expect(condominioDelRol("administrador", DOS, [], undefined, "arce")).toBe("arce");
  });

  it("sin elección, o con uno donde no tiene ese rol, el primero del rol", () => {
    expect(condominioDelRol("administrador", DOS, [], undefined)).toBe("arce");
    expect(condominioDelRol("administrador", DOS, [], undefined, "pino")).toBe("arce");
    expect(membresiaDelRol("guardia", DOS, "roble")?.condominioId).toBe("pino");
  });
});
