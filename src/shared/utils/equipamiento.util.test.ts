import { describe, expect, it } from "vitest";
import {
  CLAVES_DE_EQUIPAMIENTO,
  SIN_EQUIPAMIENTO,
  equipamientoDeLaFila,
  equipamientoHaciaLaBase,
  type FilaConEquipamiento,
} from "./equipamiento.util";

/** «Seguridad del huésped», siete equipos (14/12/2026). */
describe("el equipamiento declarado", () => {
  it("cada equipo va y vuelve de la base por su propia columna", () => {
    for (const clave of CLAVES_DE_EQUIPAMIENTO) {
      const solo = { ...SIN_EQUIPAMIENTO, [clave]: true };
      const args = equipamientoHaciaLaBase(solo);
      const encendidos = Object.entries(args).filter(([, v]) => v);
      expect(encendidos, clave).toHaveLength(1);

      const columna = encendidos[0][0].replace(/^p_/, "");
      const fila = Object.fromEntries(
        Object.keys(args).map((a) => [a.replace(/^p_/, ""), a.replace(/^p_/, "") === columna]),
      );
      expect(equipamientoDeLaFila(fila as unknown as FilaConEquipamiento)).toEqual(solo);
    }
  });

  it("una columna vacía en la base es «no lo tiene»", () => {
    expect(
      equipamientoDeLaFila({
        tiene_camara_exterior: null,
        tiene_antirruido: null,
        tiene_detector_co: null,
        tiene_sensor: null,
        tiene_no_fumar: null,
        tiene_fuga_agua: null,
        tiene_fuga_gas: null,
      }),
    ).toEqual(SIN_EQUIPAMIENTO);
  });
});
