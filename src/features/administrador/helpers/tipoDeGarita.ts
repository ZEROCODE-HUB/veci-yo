import { TIPO_PORTERIA } from "@/shared/constants/enums";

/**
 * Cómo se llama el tipo de acceso de una garita (14/12/2026). Con
 * «Personalizado» manda lo que escribió la administración; si faltara, se dice
 * «Personalizado» y no se deja el hueco.
 */
export function tipoDeGarita(garita: { tipo: string; tipoPersonalizado?: string }): string {
  if (garita.tipo === "personalizado" && garita.tipoPersonalizado?.trim()) {
    return garita.tipoPersonalizado.trim();
  }
  return TIPO_PORTERIA[garita.tipo as keyof typeof TIPO_PORTERIA] ?? "";
}
