/**
 * Los equipos de seguridad que un anfitrión declara tener («Seguridad del
 * huésped»). Cada uno es una columna `tiene_*` de `suscripcion_renta_corta`;
 * el nombre, el icono y el orden vienen de la lista `equipamiento_obligatorio`.
 *
 * Siete desde el 14/12/2026. `sensor` es «Detector de humo»: se llamaba
 * «Sensor de incendio/gas/CO2» y se quedó con la columna que ya tenía.
 */
export const CLAVES_DE_EQUIPAMIENTO = [
  "camaraExterior",
  "antirruido",
  "detectorCo",
  "sensor",
  "noFumar",
  "fugaAgua",
  "fugaGas",
] as const;

export type ClaveDeEquipamiento = (typeof CLAVES_DE_EQUIPAMIENTO)[number];

export type EquipamientoDeclarado = Record<ClaveDeEquipamiento, boolean>;

export const SIN_EQUIPAMIENTO: EquipamientoDeclarado = {
  camaraExterior: false,
  antirruido: false,
  detectorCo: false,
  sensor: false,
  noFumar: false,
  fugaAgua: false,
  fugaGas: false,
};

/** Las columnas de la base, tal como las devuelven la tabla y las funciones. */
export interface FilaConEquipamiento {
  tiene_camara_exterior: boolean | null;
  tiene_antirruido: boolean | null;
  tiene_detector_co: boolean | null;
  tiene_sensor: boolean | null;
  tiene_no_fumar: boolean | null;
  tiene_fuga_agua: boolean | null;
  tiene_fuga_gas: boolean | null;
}

export function equipamientoDeLaFila(fila: FilaConEquipamiento): EquipamientoDeclarado {
  return {
    camaraExterior: fila.tiene_camara_exterior ?? false,
    antirruido: fila.tiene_antirruido ?? false,
    detectorCo: fila.tiene_detector_co ?? false,
    sensor: fila.tiene_sensor ?? false,
    noFumar: fila.tiene_no_fumar ?? false,
    fugaAgua: fila.tiene_fuga_agua ?? false,
    fugaGas: fila.tiene_fuga_gas ?? false,
  };
}

/** Los argumentos de `guardar_alojamiento` que llevan el equipamiento. */
export function equipamientoHaciaLaBase(e: EquipamientoDeclarado) {
  return {
    p_tiene_camara_exterior: e.camaraExterior,
    p_tiene_antirruido: e.antirruido,
    p_tiene_detector_co: e.detectorCo,
    p_tiene_sensor: e.sensor,
    p_tiene_no_fumar: e.noFumar,
    p_tiene_fuga_agua: e.fugaAgua,
    p_tiene_fuga_gas: e.fugaGas,
  };
}
