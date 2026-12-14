import { tx } from "@/shared/idioma";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/shared/services/supabase";
import { estadoDe } from "@/shared/components";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { comprarPaqueteVerificaciones } from "../services/visitas.repo";

/**
 * Consumo del paquete de verificaciones de antecedentes de una vivienda.
 *
 * La pantalla lo mostraba con cuatro numeros fijos en el cliente -- 20
 * incluidas, 5 usadas, 10 suplementarias y vencimiento el 27/10/2026 --, que
 * son los que deciden si un anfitrion puede recibir al siguiente huesped.
 *
 * Sale de `consumo_verificaciones`, que cruza lo que trae la suscripcion, lo
 * comprado aparte y lo ya consumido (migracion 20260922160000).
 *
 * Desde el 01/12/2026 las incluidas son del mes (se renuevan el día 1). Las
 * extra vencen a los 90 días de comprarlas desde el 14/12/2026.
 */
export function useConsumoVerificaciones(unidadId: string | undefined) {
  const cliente = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const clave = ["visitas", "verificaciones", unidadId];
  const consulta = useQuery({
    queryKey: clave,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("consumo_verificaciones", {
        p_unidad_id: unidadId ?? "",
      });
      if (error) throw error;

      const fila = (data ?? [])[0];
      if (!fila) return null;

      return {
        incluidas: fila.incluidas,
        suscritasUsadas: fila.suscritas_usadas,
        // Lo que queda del paquete comprado, no lo comprado en total.
        suplementarias: Math.max(
          fila.suplementarias - fila.suplementarias_usadas,
          0,
        ),
        venceEn: fila.vencimiento_suplementarias,
      };
    },
    enabled: Boolean(unidadId),
  });
  const compra = useMutation({
    mutationFn: (cantidad: number) =>
      comprarPaqueteVerificaciones({ unidadId: unidadId ?? "", cantidad }),
    onSuccess: () => {
      addToast(tx("Paquete comprado"));
      return cliente.invalidateQueries({ queryKey: clave });
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo comprar el paquete")), "error"),
  });

  return {
    // Sin suscripcion de renta corta no hay paquete que mostrar.
    datos: consulta.data ?? null,
    /*
      Sin esto, «Sin información de verificaciones» salía mientras cargaba y
      para siempre si fallaba (13/11/2026).
    */
    estado: estadoDe(consulta),
    /**
     * Compra un paquete extra (03/12/2026). Sin pasarela es de pruebas; el
     * tamaño y si se puede lo decide la base. El cupo se relee al terminar.
     */
    comprar: (cantidad: number) => compra.mutateAsync(cantidad),
    comprando: compra.isPending,
  };
}
