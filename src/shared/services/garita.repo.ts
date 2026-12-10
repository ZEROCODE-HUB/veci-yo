import { supabase } from "@/shared/services/supabase";

/**
 * Qué torres le tocan al guardia que pregunta, según su garita (10/12/2026).
 *
 * La base decide --`ambito_de_mi_garita`--: devuelve las torres de su garita, o
 * ninguna fila si no lo limita ninguna (no es guardia, tiene la garita sin
 * torres, o no tiene garita). Aquí solo se traduce: `null` es «todo el
 * edificio», y una lista es «solo estas torres».
 */
export interface AmbitoDeGarita {
  torreIds: string[] | null;
  /** El nombre de la garita; vacío si no lo limita ninguna. */
  garita: string;
}

export async function obtenerAmbitoDeGarita(condominioId: string): Promise<AmbitoDeGarita> {
  const { data, error } = await supabase.rpc("ambito_de_mi_garita", { p_condominio_id: condominioId });
  if (error) throw error;
  const filas = data ?? [];
  if (filas.length === 0) return { torreIds: null, garita: "" };
  return { torreIds: filas.map((f) => f.torre_id), garita: filas[0].porteria_nombre };
}

/** Los enlaces nivel ↔ torre del edificio, para saber de qué torres es un cupo sin torre. */
export async function obtenerEnlacesDeNivel(
  condominioId: string,
): Promise<Array<{ nivelId: string; torreId: string }>> {
  const { data, error } = await supabase
    .from("nivel_torre")
    .select("nivel_id, torre_id")
    .eq("condominio_id", condominioId);
  if (error) throw error;
  return (data ?? []).map((e) => ({ nivelId: e.nivel_id, torreId: e.torre_id }));
}
