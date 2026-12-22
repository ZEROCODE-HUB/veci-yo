import { tx } from "@/shared/idioma";

/**
 * Las pestañas de Arquitectura, en el orden en que se llena el edificio
 * (22/12/2026, FigJam #1): Condominio, Garitas, Torres y Niveles de
 * estacionamiento. Las usan la pantalla y la tarjeta «Tu edificio, paso a
 * paso», para que digan lo mismo y en el mismo orden.
 *
 * El orden anterior --Garitas, Niveles, Torres-- se pidió el 10/12/2026; manda
 * el nuevo. Desde el 11/12/2026 un nivel se puede crear dentro del formulario
 * de la torre, así que Torres antes que Niveles funciona. «Niveles de
 * estacionamiento» y no «Estacionamientos»: así se llaman las cocheras de
 * dentro de cada torre, y son otra cosa.
 */
export const PESTANA = {
  condominio: tx("Condominio"),
  garitas: tx("Garitas"),
  torres: tx("Torres"),
  niveles: tx("Niveles de estacionamiento"),
} as const;

export const PESTANAS_DE_ARQUITECTURA = [
  PESTANA.condominio,
  PESTANA.garitas,
  PESTANA.torres,
  PESTANA.niveles,
] as const;
