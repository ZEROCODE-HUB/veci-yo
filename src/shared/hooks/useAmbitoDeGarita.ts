import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth-store";
import { useUbicacionStore } from "@/stores/ubicacion-store";
import { obtenerAmbitoDeGarita, type AmbitoDeGarita } from "@/shared/services/garita.repo";
import { condominioDelRol } from "./condominioDelRol";

/**
 * Lo que ve el guardia en este edificio, según su garita (10/12/2026).
 *
 * Solo pregunta cuando el rol activo es guardia: quien administra y además es
 * guardia, o entra como vecino, ve lo suyo sin límite (la regla 8: la consulta
 * declara su ámbito, RLS es el techo). Mientras no llega la respuesta
 * `cargando` va en `true` y quien filtre debe esperar, para no enseñar un
 * instante lo de todas las torres.
 */
export function useAmbitoDeGarita(): AmbitoDeGarita & { cargando: boolean; acotado: boolean } {
  const rolActivo = useAuthStore((s) => s.rolActivo);
  const edificioElegido = useAuthStore((s) => s.edificioElegido);
  const condominios = useAuthStore((s) => s.condominios);
  const misUnidades = useAuthStore((s) => s.unidades);
  const ubicaciones = useUbicacionStore((s) => s.ubicaciones);
  const elegida = ubicaciones.find((u) => u.favorito) ?? ubicaciones[0];
  // El mismo edificio que `useUnidadesDisponibles`, sin pasar por
  // `useCondominioActivo`, que depende de él y haría un círculo.
  const condominioId = condominioDelRol(rolActivo, condominios, misUnidades, elegida, edificioElegido) ?? "";
  const aplica = rolActivo === "guardia" && Boolean(condominioId);

  const query = useQuery({
    queryKey: ["ambito-de-garita", condominioId],
    queryFn: () => obtenerAmbitoDeGarita(condominioId),
    enabled: aplica,
  });

  const torreIds = aplica ? query.data?.torreIds ?? null : null;
  return {
    torreIds,
    garita: aplica ? query.data?.garita ?? "" : "",
    cargando: aplica && query.isLoading,
    acotado: torreIds !== null,
  };
}
