import { useQuery } from "@tanstack/react-query";
import { VOCABULARIO_DE_SIEMPRE, type Vocabulario } from "@/shared/idioma/vocabulario";
import { obtenerVocabulario } from "@/shared/services/vocabulario.repo";
import { useCondominioActivo } from "./useCondominioActivo";

export const claveDeVocabulario = (condominioId: string | null) => ["vocabulario", condominioId ?? "sin-edificio"];

/**
 * Las palabras del edificio en que se trabaja (22/12/2026, FigJam #1). Sin
 * edificio, mientras carga o si falla, las de siempre: un texto con la palabra
 * de siempre se entiende, y una pantalla esperando a esto no.
 */
export function useVocabularioDelEdificio(): Vocabulario {
  const condominioId = useCondominioActivo();
  const { data } = useQuery({
    queryKey: claveDeVocabulario(condominioId),
    queryFn: () => obtenerVocabulario(condominioId ?? ""),
    enabled: Boolean(condominioId),
    staleTime: 10 * 60 * 1000,
  });
  return data ?? VOCABULARIO_DE_SIEMPRE;
}
