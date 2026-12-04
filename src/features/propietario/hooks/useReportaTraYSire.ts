import { useQuery } from "@tanstack/react-query";
import { obtenerSiReportaTraYSire } from "../services/suscripcion.repo";

export const REPORTA_TRA_Y_SIRE_KEY = ["renta-corta", "reporta-tra-y-sire"];

/**
 * Si la vivienda reporta a la TRA y al SIRE, que son trámites de Colombia
 * (04/12/2026). Lo decide la base (`reporta_tra_y_sire_de_la_unidad`), que
 * responde a cualquiera de la vivienda y a la administración, no la pantalla
 * mirando el país.
 *
 * Hasta que llega la respuesta, `false`: enseñar un instante de menos en
 * Colombia no hace daño; enseñar la TRA en Perú, sí.
 */
export function useReportaTraYSire(unidadId: string | undefined): boolean {
  const consulta = useQuery({
    queryKey: [...REPORTA_TRA_Y_SIRE_KEY, unidadId],
    queryFn: () => obtenerSiReportaTraYSire(unidadId ?? ""),
    enabled: Boolean(unidadId),
    staleTime: Infinity,
  });
  return consulta.data === true;
}
