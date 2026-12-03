import { tx } from "@/shared/idioma";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { comprarPaqueteDeReportes, obtenerCuposDeReporte } from "../services/visitas.repo";

/**
 * Las TRA y las SIRE que le quedan a la vivienda, y la compra de más
 * (01/12/2026). Cuántas trae la suscripción, cuántas el paquete y cuánto
 * cuesta salen de la base.
 */
export function useCuposDeReporte(unidadId: string) {
  const cliente = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const clave = ["visitas", "cupos-de-reporte", unidadId];
  const consulta = useQuery({ queryKey: clave, queryFn: () => obtenerCuposDeReporte(unidadId) });
  const compra = useMutation({
    mutationFn: (tipo: "tra" | "sire") => comprarPaqueteDeReportes(unidadId, tipo),
    onSuccess: () => {
      addToast(tx("Paquete comprado"));
      return cliente.invalidateQueries({ queryKey: clave });
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo comprar el paquete")), "error"),
  });
  return {
    cupos: consulta.data ?? [],
    comprar: compra.mutateAsync,
    comprando: compra.isPending ? compra.variables : null,
  };
}
