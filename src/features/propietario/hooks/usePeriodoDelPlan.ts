import { useQuery } from "@tanstack/react-query";
import { obtenerPeriodoDelPlan } from "../services/periodoDelPlan.repo";
import { hoyEnIso } from "../services/suscripcionVigente";
import { diasQueQuedan } from "../helpers/diasQueQuedan";

/**
 * Cuántos días le quedan al periodo de la renta corta, y si es la prueba
 * gratis (14/12/2026, Mijael: «que se vea cuántos días le quedan de prueba
 * gratuita»). Nulo mientras no se sabe o sin periodo.
 */
export function usePeriodoDelPlan(unidadId: string | undefined) {
  const consulta = useQuery({
    queryKey: ["suscripcion", unidadId, "periodo"],
    queryFn: () => obtenerPeriodoDelPlan(unidadId ?? ""),
    enabled: Boolean(unidadId),
  });
  const periodo = consulta.data;
  if (!periodo) return null;
  return { dias: diasQueQuedan(periodo.hasta, hoyEnIso()), sinCobro: periodo.sinCobro };
}
