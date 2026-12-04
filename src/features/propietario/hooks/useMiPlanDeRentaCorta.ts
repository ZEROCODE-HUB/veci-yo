import { useQuery } from "@tanstack/react-query";
import { estadoDe } from "@/shared/components";
import { useUnidadActiva } from "@/shared/hooks";
import { useConsumoVerificaciones } from "@/features/visitas/hooks/useConsumoVerificaciones";
import { obtenerSuscripcion } from "../services/suscripcion.repo";
import { suscripcionVigente } from "../services/suscripcionVigente";
import { useLoQueTraeElPlan } from "./useLoQueTraeElPlan";

/**
 * Lo que necesita «Mi plan de renta corta» (03/12/2026): si la vivienda tiene
 * la renta corta, lo que trae el plan y las verificaciones que quedan, con la
 * compra de extras. Separado de la configuración, que solo configura.
 */
export function useMiPlanDeRentaCorta() {
  const unidadId = useUnidadActiva()?.unidadId ?? "";
  const consultaSuscripcion = useQuery({
    queryKey: ["suscripcion", unidadId],
    queryFn: () => obtenerSuscripcion(unidadId),
    enabled: Boolean(unidadId),
  });
  const { plan, estado: cargaDelPlan } = useLoQueTraeElPlan(unidadId || undefined);
  const consumo = useConsumoVerificaciones(unidadId || undefined);

  return {
    tieneSuscripcion: suscripcionVigente(consultaSuscripcion.data ?? null),
    cargaDeLaSuscripcion: estadoDe(consultaSuscripcion),
    plan,
    cargaDelPlan,
    consumo,
  };
}
