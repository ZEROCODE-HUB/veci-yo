import { describe, expect, it, vi } from "vitest";

// `useLista` importa el cliente de Supabase, que arrastra React Native. Aquí
// solo se prueba la parte pura.
vi.mock("@/shared/services/supabase", () => ({ supabase: {} }));

const { SEMILLA } = await import("@/pruebas/listasDeLaBase");
const { equipamientoDeLaLista } = await import("./useEquipamientoObligatorio");

/**
 * Del administrador salen el nombre, el icono y el orden; qué casillas hay lo
 * fijan las columnas `tiene_*` de la base (28/10/2026).
 */
const semilla = SEMILLA.equipamiento_obligatorio ?? [];

describe("equipamientoDeLaLista", () => {
  it("las siete de la semilla, en el orden de Mijael (14/12/2026)", () => {
    expect(equipamientoDeLaLista(semilla)).toEqual([
      { clave: "camaraExterior", etiqueta: "Cámara de seguridad exterior", icono: "📹" },
      { clave: "antirruido", etiqueta: "Monitor de decibeles de ruido activo", icono: "🔇" },
      { clave: "detectorCo", etiqueta: "Detector de monóxido de carbono", icono: "⚠️" },
      { clave: "sensor", etiqueta: "Detector de humo", icono: "💨" },
      { clave: "noFumar", etiqueta: "Señalética de no fumar", icono: "🚭" },
      { clave: "fugaAgua", etiqueta: "Dispositivos de detección de fugas de agua", icono: "💧" },
      { clave: "fugaGas", etiqueta: "Dispositivos de detección de fugas de gas", icono: "🔥" },
    ]);
  });

  it("respeta el orden y el nombre que ponga el administrador", () => {
    const reordenada = [{ ...semilla[3], etiqueta: "Sensor de humo" }, semilla[1]];
    expect(equipamientoDeLaLista(reordenada).map((e) => [e.clave, e.etiqueta])).toEqual([
      ["sensor", "Sensor de humo"],
      ["antirruido", "Monitor de decibeles de ruido activo"],
    ]);
  });

  it("ignora una opción cuya clave no es una columna", () => {
    const rara = { ...semilla[0], codigo: "extintor", extra: { clave_en_codigo: "extintor" } };
    expect(equipamientoDeLaLista([rara])).toEqual([]);
  });
});
