import { supabase } from "@/shared/services/supabase";
import type { Database } from "@/shared/types/database.types";

type Origen = Database["public"]["Enums"]["origen_verificacion"];
type Resultado = Database["public"]["Enums"]["resultado_verificacion"];

/** Una verificación de antecedentes hecha para un huésped de la vivienda. */
export interface VerificacionHecha {
  id: string;
  /** `timestamptz` tal como llega de la base. */
  ejecutadaEn: string;
  huesped: string;
  origen: Origen | null;
  resultado: Resultado;
}

const SELECT_HISTORIAL =
  "id, ejecutada_en, origen, resultado, invitado:invitado_id ( nombre, apellidos )" as const;

/**
 * Todas las verificaciones de antecedentes de una vivienda, la más reciente
 * primero (04/12/2026, el cliente pidió el historial completo). Solo
 * antecedentes: TRA y SIRE no se descuentan de nada y no viven en esta tabla.
 * RLS (`verificacion_antecedentes_lectura`) deja leerlas a quien configura el
 * alojamiento.
 */
export async function obtenerHistorialDeVerificaciones(
  unidadId: string,
): Promise<VerificacionHecha[]> {
  const { data, error } = await supabase
    .from("verificacion_antecedentes")
    .select(SELECT_HISTORIAL)
    .eq("unidad_id", unidadId)
    .order("ejecutada_en", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((fila) => ({
    id: fila.id,
    ejecutadaEn: fila.ejecutada_en,
    huesped: [fila.invitado?.nombre, fila.invitado?.apellidos].filter(Boolean).join(" "),
    origen: fila.origen ?? null,
    resultado: fila.resultado,
  }));
}
