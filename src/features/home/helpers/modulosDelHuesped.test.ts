import { describe, expect, it } from "vitest";
import { modulosDelHuesped } from "./modulosDelHuesped";

const MODULOS = ["correspondencia", "visitas", "zonas-comunes", "anuncios", "ranking", "reglas"].map((id) => ({
  id,
  label: id === "anuncios" ? "Anuncios y encuestas" : id,
}));
const ALOJAMIENTO = { id: "mi-alojamiento", label: "Mi alojamiento" };

describe("los módulos del huésped (14/12/2026)", () => {
  it("antes del check-in solo se abren «Mi alojamiento» y «Reglamentos»", () => {
    const modulos = modulosDelHuesped(MODULOS, ALOJAMIENTO, true);
    expect(modulos.filter((m) => !m.bloqueado).map((m) => m.id)).toEqual(["reglas", "mi-alojamiento"]);
    expect(modulos.filter((m) => m.bloqueado).map((m) => m.id)).toEqual([
      "correspondencia",
      "visitas",
      "zonas-comunes",
      "anuncios",
    ]);
  });

  it("después del check-in se abren todos (control)", () => {
    const modulos = modulosDelHuesped(MODULOS, ALOJAMIENTO, false);
    expect(modulos.some((m) => m.bloqueado)).toBe(false);
  });

  it("nunca el cuadro de honor, y los anuncios sin «encuestas»", () => {
    const modulos = modulosDelHuesped(MODULOS, ALOJAMIENTO, false);
    expect(modulos.map((m) => m.id)).not.toContain("ranking");
    expect(modulos.find((m) => m.id === "anuncios")?.label).toBe("Anuncios");
  });
});
