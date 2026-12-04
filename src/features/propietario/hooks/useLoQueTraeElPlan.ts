import { useQuery } from "@tanstack/react-query";
import { estadoDe } from "@/shared/components";
import { obtenerLoQueTraeElPlan } from "../services/suscripcion.repo";

export const LO_QUE_TRAE_EL_PLAN_KEY = ["suscripcion", "lo-que-trae"];

/** Cuántas verificaciones, TRA y SIRE trae el plan de la vivienda cada mes. */
export function useLoQueTraeElPlan(unidadId: string | undefined) {
  const consulta = useQuery({
    queryKey: [...LO_QUE_TRAE_EL_PLAN_KEY, unidadId],
    queryFn: () => obtenerLoQueTraeElPlan(unidadId ?? ""),
    enabled: Boolean(unidadId),
  });
  return { plan: consulta.data ?? null, estado: estadoDe(consulta) };
}
