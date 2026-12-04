import { useLoQueTraeElPlan } from "./useLoQueTraeElPlan";

/**
 * Si la vivienda reporta a la TRA y al SIRE, que son trámites de Colombia
 * (04/12/2026). Lo decide la base --`lo_que_trae_la_renta_corta`, que pregunta
 * a `reporta_tra_y_sire_en`--, no la pantalla mirando el país.
 *
 * Hasta que llega la respuesta, `false`: enseñar un instante de menos en
 * Colombia no hace daño; enseñar la TRA en Perú, sí.
 */
export function useReportaTraYSire(unidadId: string | undefined): boolean {
  return useLoQueTraeElPlan(unidadId).plan?.traYSireIlimitados === true;
}
