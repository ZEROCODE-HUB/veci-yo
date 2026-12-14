import { supabase } from "@/shared/services/supabase";

/** El periodo de la suscripción de renta corta que corre ahora (14/12/2026). */
export interface PeriodoDelPlan {
  /** `yyyy-MM-dd`: el último día que cubre. */
  hasta: string;
  /** Activado sin cobro (modo de pruebas, sin pasarela): es la prueba gratis. */
  sinCobro: boolean;
}

const SELECT_PERIODO = "hasta, referencia_pago, suscripcion_renta_corta!inner ( unidad_id )" as const;

/** El último periodo de la suscripción de una vivienda; nulo si no tiene ninguno. */
export async function obtenerPeriodoDelPlan(unidadId: string): Promise<PeriodoDelPlan | null> {
  const { data, error } = await supabase
    .from("periodo_suscripcion")
    .select(SELECT_PERIODO)
    .eq("suscripcion_renta_corta.unidad_id", unidadId)
    .order("desde", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { hasta: data.hasta, sinCobro: !data.referencia_pago };
}
