import { useQuery } from "@tanstack/react-query";
import { horarioDeSalida } from "../services/visitas.repo";

/**
 * La hora de salida del último día de una vivienda de renta corta (04/12/2026),
 * `HH:mm`, o nulo si puede salir a cualquier hora o todavía no se sabe.
 */
export function useHorarioDeSalida(unidadId: string | undefined) {
  const consulta = useQuery({
    queryKey: ["visitas", "horario-de-salida", unidadId],
    queryFn: () => horarioDeSalida(unidadId ?? ""),
    enabled: Boolean(unidadId),
  });
  return consulta.data ?? null;
}
