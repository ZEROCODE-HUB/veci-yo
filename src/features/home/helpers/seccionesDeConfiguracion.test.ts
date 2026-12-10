import { describe, expect, it } from "vitest";
import { CONFIG_ADMIN_OPCIONES, grupoDeConfiguracion } from "./seccionesDeConfiguracion";

describe("las secciones de Configuración del edificio", () => {
  const claves = CONFIG_ADMIN_OPCIONES.map((o) => o.key);

  it("«Zonas comunes» está y lleva a la gestión de zonas de la administración", () => {
    const zonas = CONFIG_ADMIN_OPCIONES.find((o) => o.key === "zonas");
    expect(zonas?.label).toBe("ZONAS COMUNES");
    expect(zonas?.screen).toBe("GestionZonas");
  });

  it("va justo después de Arquitectura y antes de Permisos", () => {
    expect(claves.slice(0, 4)).toEqual(["arquitectura", "zonas", "permisos", "seguridad"]);
  });

  it("no repite claves ni pantallas", () => {
    expect(new Set(claves).size).toBe(claves.length);
    const pantallas = CONFIG_ADMIN_OPCIONES.map((o) => o.screen);
    expect(new Set(pantallas).size).toBe(pantallas.length);
  });

  it("el grupo de la tarjeta lleva el título de la sección", () => {
    expect(grupoDeConfiguracion("permisos")).toEqual({ id: "permisos", titulo: "PERMISOS" });
  });

  it("pedir una sección que no existe falla en vez de pintar un grupo sin título", () => {
    expect(() => grupoDeConfiguracion("nada")).toThrow(/nada/);
  });
});
