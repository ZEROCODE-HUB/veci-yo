import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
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
