import { tx } from "@/shared/idioma";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUIStore } from "@/stores";
import { useCondominioActivo } from "@/shared/hooks";
import { mensajeDeError } from "@/shared/utils/error.util";
import { descartarPaso, obtenerPasosDescartados } from "../services/pasosDescartados.repo";

/** Lo que cada uno quitó de su tarjeta de pasos, en el edificio activo (18/11/2026). */
export function usePasosDescartados() {
  const cliente = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const condominioId = useCondominioActivo() ?? "";
  const clave = ["inicio", "pasos-descartados", condominioId];
  const consulta = useQuery({
    queryKey: clave,
    queryFn: () => obtenerPasosDescartados(condominioId),
    enabled: Boolean(condominioId),
  });
  const descartar = useMutation({
    mutationFn: (paso: string) => descartarPaso(condominioId, paso),
    // Se quita de la vista al momento; si la base no lo guarda, vuelve y se dice.
    onMutate: (paso) => {
      cliente.setQueryData<string[]>(clave, (antes = []) => [...antes, paso]);
    },
    onError: (e) => {
      void cliente.invalidateQueries({ queryKey: clave });
      addToast(mensajeDeError(e, tx("No se pudo quitar")), "error");
    },
  });
  return {
    descartados: consulta.data ?? [],
    descartar: (paso: string) => descartar.mutate(paso),
  };
}
