import { tx } from "@/shared/idioma";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mensajeDeError } from "@/shared/utils/error.util";
import { supabase } from "@/shared/services/supabase";
import { useAmbitoDeGarita, useCondominioActivo } from "@/shared/hooks";
import { obtenerEnlacesDeNivel } from "@/shared/services/garita.repo";
import { cupoEsDeMiGarita } from "../helpers/cuposDeMiGarita";
import { useUIStore } from "@/stores";
import { estadoDe } from "@/shared/components";
import {
  asignarEstacionamiento,
  liberarEstacionamiento,
} from "@/features/administrador/services/arquitectura.repo";

/**
 * Estacionamientos de visita del condominio, con su ocupacion.
 *
 * El modal de asignacion generaba los cupos en el cliente: `B01`..`B20` a
 * partir de `estacionamientos.total || 20`. Los estacionamientos son filas con
 * su propio codigo y su propia ubicacion, asi que un condominio cuyos cupos se
 * llamen "V-1" o "S2-14" veia veinte casillas que no existen.
 */
export interface CupoVisita {
  uuid: string;
  codigo: string;
  ubicacion: string;
  ocupado: boolean;
  /** Visita que lo ocupa ahora mismo, si lo esta. */
  visitaId: string | null;
  torreId: string | null;
  nivelId: string | null;
}

/**
 * `deMiGarita` (10/12/2026): para quien asigna cupos desde la portería. Un
 * guardia con garita solo ve los cupos de las torres de su garita --y los
 * compartidos--; la base le rechaza los demás. Sin garita, o fuera de la
 * portería, ve todos.
 */
export function useEstacionamientosVisita(opciones: { deMiGarita?: boolean } = {}) {
  const condominioId = useCondominioActivo() ?? "";
  const ambito = useAmbitoDeGarita();
  const limitada = Boolean(opciones.deMiGarita) && ambito.acotado;
  const enlacesDeNivel = useQuery({
    queryKey: ["visitas", "enlaces-de-nivel", condominioId],
    queryFn: () => obtenerEnlacesDeNivel(condominioId),
    enabled: limitada && Boolean(condominioId),
  });
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const clave = ["visitas", "estacionamientos", condominioId];
  /*
    El «n de m disponibles» del inicio sale de la consulta de arquitectura, no
    de esta: sin refrescarla tambien, asignar un cupo dejaba el contador como
    estaba hasta recargar.
  */
  const refrescar = () => {
    queryClient.invalidateQueries({ queryKey: clave });
    queryClient.invalidateQueries({ queryKey: ["condominio", "arquitectura"] });
  };

  const query = useQuery({
    queryKey: clave,
    queryFn: async (): Promise<CupoVisita[]> => {
      const { data, error } = await supabase
        .from("estacionamiento")
        // En una sola pieza: Supabase deduce la forma del literal del `select`,
        // y concatenado devolvia `GenericStringError`.
        .select(
          `id, codigo, ubicacion, torre_id, nivel_id,
           asignaciones:asignacion_estacionamiento ( visita_id, liberado_en )`,
        )
        .eq("condominio_id", condominioId)
        .eq("tipo", "visitante")
        .order("codigo");

      if (error) throw error;

      return (data ?? []).map((fila) => ({
        uuid: fila.id,
        codigo: fila.codigo,
        ubicacion: fila.ubicacion ?? "",
        torreId: fila.torre_id,
        nivelId: fila.nivel_id,
        ocupado: (fila.asignaciones ?? []).some(
          (a) => a.liberado_en === null,
        ),
        visitaId:
          (fila.asignaciones ?? []).find((a) => a.liberado_en === null)
            ?.visita_id ?? null,
      }));
    },
    enabled: Boolean(condominioId),
  });

  /*
    El `insert` y el `update` estaban escritos aqui **y** en
    `arquitectura.repo`, iguales los dos. La copia del repositorio no la
    llamaba nadie, asi que la de aqui era la que corria y la otra se quedo de
    documentacion falsa: quien la leyera creeria que ese es el camino.
  */
  const asignar = useMutation({
    mutationFn: (params: { estacionamientoUuid: string; visitaUuid: string }) =>
      asignarEstacionamiento(params.estacionamientoUuid, params.visitaUuid),
    onSuccess: () => {
      addToast(tx("Estacionamiento asignado"), "success");
      refrescar();
    },
    onError: (error: Error) => addToast(mensajeDeError(error, tx("No se pudo guardar el cambio")), "error"),
  });

  /**
   * Soltar un cupo a mano.
   *
   * Normalmente se suelta solo, cuando la visita termina o se cancela. Pero
   * `liberarEstacionamiento` llevaba dias escrita sin que la llamara nadie, y
   * el hueco se ve en dos casos reales:
   *
   *   · el visitante mueve el coche antes de irse;
   *   · alguien **deshace** una salida --se puede-- y entonces el cupo se
   *     queda tomado sin nadie dentro y no hay forma de soltarlo (R-8, R-19).
   *
   * Es de porteria y administracion: la politica de
   * `asignacion_estacionamiento` ya lo limita, esto solo pone el boton.
   */
  const liberar = useMutation({
    mutationFn: (estacionamientoUuid: string) =>
      liberarEstacionamiento(estacionamientoUuid),
    onSuccess: () => {
      addToast(tx("Estacionamiento liberado"), "success");
      refrescar();
    },
    onError: (error: Error) => addToast(mensajeDeError(error, tx("No se pudo guardar el cambio")), "error"),
  });

  const todos = query.data ?? [];
  // Hasta que llega el ámbito no se enseña ninguno: serían los de todas las torres.
  const esperando = Boolean(opciones.deMiGarita) && (ambito.cargando || (limitada && enlacesDeNivel.isLoading));
  const cupos = esperando
    ? []
    : limitada
      ? todos.filter((c) => cupoEsDeMiGarita(c, ambito.torreIds ?? [], enlacesDeNivel.data ?? []))
      : todos;

  return {
    cupos,
    /**
     * Codigos ocupados por cada visita. Reemplaza al mapa en memoria
     * `{ B03: '1-0' }` del store, que se perdia al recargar y nunca coincidio
     * con ningun estacionamiento real.
     */
    porVisita: cupos.reduce<Record<string, string[]>>((mapa, cupo) => {
      if (cupo.visitaId) {
        (mapa[cupo.visitaId] ??= []).push(cupo.codigo);
      }
      return mapa;
    }, {}),
    cargando: query.isLoading || esperando,
    /** Carga y fallo de la lista: sin esto, un fallo se leía «no hay cupos». */
    estado: estadoDe(query),
    asignando: asignar.isPending,
    /*
      Devuelven si se guardó (13/11/2026): el modal espera la respuesta en vez
      de cerrarse antes. Nunca rechazan; el aviso del fallo ya sale arriba.
    */
    asignar: (estacionamientoUuid: string, visitaUuid: string) =>
      asignar.mutateAsync({ estacionamientoUuid, visitaUuid }).then(
        () => true,
        () => false,
      ),
    liberando: liberar.isPending,
    /** El cupo que se está soltando ahora, para que solo ese diga «Liberando…». */
    liberandoUuid: liberar.isPending ? (liberar.variables ?? null) : null,
    liberar: (estacionamientoUuid: string) =>
      liberar.mutateAsync(estacionamientoUuid).then(
        () => true,
        () => false,
      ),
  };
}
