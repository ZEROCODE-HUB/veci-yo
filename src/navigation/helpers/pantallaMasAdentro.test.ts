import { describe, expect, it } from "vitest";
import type { NavigationState } from "@react-navigation/native";
import { pantallaMasAdentro } from "./pantallaMasAdentro";

const estado = (rutas: Array<{ name: string; state?: unknown }>, index: number) =>
  ({ index, routes: rutas.map((r, i) => ({ key: `${r.name}-${i}`, ...r })) }) as unknown as NavigationState;

describe("pantallaMasAdentro", () => {
  it("baja por la pestaña activa hasta la pantalla que se ve", () => {
    const perfil = estado([{ name: "Perfil" }, { name: "Chat" }], 1);
    const pestanas = estado([{ name: "InicioTab" }, { name: "PerfilTab", state: perfil }], 1);
    expect(pantallaMasAdentro(estado([{ name: "App", state: pestanas }], 0))).toBe("Chat");
  });

  it("no confunde la pestaña activa con otra que tiene el chat abierto", () => {
    const inicio = estado([{ name: "Home" }, { name: "Chat" }], 1);
    const pestanas = estado([{ name: "InicioTab", state: inicio }, { name: "PerfilTab" }], 1);
    expect(pantallaMasAdentro(estado([{ name: "App", state: pestanas }], 0))).toBe("PerfilTab");
  });

  it("sin índice toma la última ruta, y sin estado no devuelve nada", () => {
    expect(pantallaMasAdentro({ routes: [{ name: "A" }, { name: "B" }] } as never)).toBe("B");
    expect(pantallaMasAdentro(undefined)).toBeUndefined();
  });
});
