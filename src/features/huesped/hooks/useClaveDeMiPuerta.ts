import { useQuery } from "@tanstack/react-query";
import { obtenerClaveDeMiPuerta } from "../services";

/** La clave de la puerta del huésped con la estancia en curso, o nulo. */
export function useClaveDeMiPuerta(unidadId: string | undefined) {
  const consulta = useQuery({
    queryKey: ["huesped", "clave-puerta", unidadId],
    queryFn: () => obtenerClaveDeMiPuerta(unidadId ?? ""),
    enabled: Boolean(unidadId),
  });
  return consulta.data ?? null;
}
