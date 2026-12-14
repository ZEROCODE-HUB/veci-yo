import { useQuery } from "@tanstack/react-query";
import { esperoElCheckin } from "../services/huesped.service";

/**
 * Si el huésped todavía espera el check-in en esta vivienda (14/12/2026). Se
 * relee al volver a la app: el check-in lo marca la portería, no él.
 */
export function useEsperoElCheckin(unidadId: string | undefined, activo = true): boolean {
  const consulta = useQuery({
    queryKey: ["huesped", "espera-checkin", unidadId],
    queryFn: () => esperoElCheckin(unidadId ?? ""),
    enabled: activo && Boolean(unidadId),
    refetchOnWindowFocus: true,
  });
  return consulta.data === true;
}
