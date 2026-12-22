import { tx } from "@/shared/idioma";
import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/shared/services/supabase";
import { useCondominioActivo, useParametrosDeLaBase } from "@/shared/hooks";
import { useUIStore } from "@/stores/ui-store";
import type { Deposito, Torre } from "@/stores/admin-store";
import {
  actualizarDeposito,
  actualizarPorteria,
  actualizarTorre,
  actualizarUnidad,
  crearDeposito,
  actualizarEstacionamiento,
  crearEstacionamiento,
  eliminarEstacionamiento,
  crearPorteria,
  crearTorre,
  crearUnidad,
  eliminarDeposito,
  eliminarPorteria,
  eliminarTorre,
  eliminarUnidad,
  eliminarViviendas,
  obtenerArquitectura,
  crearNiveles,
  actualizarNivel,
  eliminarNivel,
  type ConstruccionDeTorre,
  type DatosNivel,
  type EnlacesDeTorre,
} from "../services/arquitectura.repo";
import { mensajeDeError } from "@/shared/utils/error.util";
import { estadoDe } from "@/shared/components";
import { lineasDelBorrado } from "../helpers/borradoDeViviendas";

/*
  Para que la ventana que guarda espere a que termine (13/11/2026): cerraba al
  pulsar y escribía por detrás, así que un fallo se veía con la ventana ya
  cerrada y lo escrito perdido. `true` si salió bien; el motivo de un fallo ya
  lo avisa la propia mutación.
*/
const esperar = (promesa: Promise<unknown>) => promesa.then(() => true, () => false);

export const arquitecturaQueryKey = ["administrador", "arquitectura"] as const;

/**
 * Arquitectura del condominio. Antes cada operacion escribia en el store de
 * Zustand y ademas invalidaba una consulta que leia ese mismo store.
 */
export function useAdministradorArquitectura() {
  const client = useQueryClient();
  const condominioId = useCondominioActivo() ?? "";
  const addToast = useUIStore((s) => s.addToast);
  // El tope de viviendas por torre y cómo se saca el piso: los pone la base.
  const parametrosDeLaBase = useParametrosDeLaBase();

  const query = useQuery({
    queryKey: [...arquitecturaQueryKey, condominioId],
    queryFn: () => obtenerArquitectura(condominioId),
    // Sin edificio, la consulta traería la de todos los que deja RLS (11/12/2026).
    enabled: Boolean(condominioId),
  });

  const invalidar = () => {
    void client.invalidateQueries({ queryKey: arquitecturaQueryKey });
    // Los selectores de unidad de toda la app dependen de esto.
    void client.invalidateQueries({ queryKey: ["unidades-disponibles"] });
    /*
      Y la otra consulta de lo mismo. `useDatosCondominio` pide la arquitectura
      con su propia clave --`["condominio", "arquitectura", id]`-- para llenar
      el store que leen la portada, el directorio y el alojamiento del huesped.

      Sin esto, dar de alta una cochera se veia al momento en Arquitectura y en
      ningun otro sitio: la portada seguia diciendo «1 de 1 disponibles» con dos
      creadas, hasta que pasaran cinco minutos o alguien recargara. Lo mismo con
      torres, viviendas, depositos y porterias.
    */
    void client.invalidateQueries({ queryKey: ["condominio", "arquitectura"] });
  };

  /*
    Los estacionamientos y depósitos al momento (Para Claude 209, 03/11/2026):
    si el propietario rechaza uno desde su celular, la base lo suelta de la
    vivienda y esta pantalla seguía enseñándolo asignado hasta recargar. Un
    canal por pantalla montada, con nombre propio para que no choquen.
  */
  const canalId = useRef(`arquitectura-${Math.random().toString(36).slice(2)}`);
  useEffect(() => {
    const releer = () => {
      void client.invalidateQueries({ queryKey: arquitecturaQueryKey });
      void client.invalidateQueries({ queryKey: ["condominio", "arquitectura"] });
    };
    const canal = supabase
      .channel(canalId.current)
      .on("postgres_changes", { event: "*", schema: "public", table: "estacionamiento" }, releer)
      .on("postgres_changes", { event: "*", schema: "public", table: "deposito" }, releer)
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [client]);

  const alFallar = (error: unknown) =>
    addToast(
      mensajeDeError(error, tx("No se pudo guardar el cambio")),
      "error",
    );

  const opciones = { onSuccess: invalidar, onError: alFallar };

  const nuevaTorre = useMutation({
    // Si los parámetros no hubieran llegado, `numero` lanza y el fallo se
    // enseña como cualquier otro: no se crea una torre con un tope inventado.
    mutationFn: ({ datos, construccion }: { datos: Partial<Torre>; construccion?: ConstruccionDeTorre }) =>
      crearTorre(
        condominioId,
        datos,
        { viviendasMaximo: parametrosDeLaBase.numero("torre_viviendas_maximo") },
        construccion,
      ),
    ...opciones,
  });
  /*
    Lo guardado entra en la lista al momento: el formulario se rellena con la
    torre de la lista, y si se volvía a abrir antes de que la lista se
    recargara salía lo de antes (QA 23/10/2026, ubicación del estacionamiento
    de visita).
  */
  const editarTorre = useMutation({
    mutationFn: ({ uuid, datos, enlaces }: { uuid: string; datos: Partial<Torre>; enlaces?: EnlacesDeTorre }) =>
      actualizarTorre(uuid, datos, enlaces),
    onMutate: ({ uuid, datos, enlaces }) => {
      client.setQueryData<Awaited<ReturnType<typeof obtenerArquitectura>>>(
        [...arquitecturaQueryKey, condominioId],
        (antes) =>
          antes
            ? {
                ...antes,
                torres: antes.torres.map((t) =>
                  t.uuid === uuid
                    ? { ...t, ...datos, garitaIds: enlaces?.garitaIds ?? t.garitaIds, nivelIds: enlaces?.nivelIds ?? t.nivelIds }
                    : t,
                ),
              }
            : antes,
      );
    },
    ...opciones,
  });
  const borrarTorre = useMutation({
    mutationFn: (uuid: string) => eliminarTorre(uuid),
    ...opciones,
  });

  const nuevaUnidad = useMutation({
    mutationFn: (datos: Parameters<typeof crearUnidad>[1]) =>
      crearUnidad(condominioId, datos),
    ...opciones,
  });
  const editarUnidad = useMutation({
    mutationFn: ({
      uuid,
      datos,
    }: {
      uuid: string;
      datos: Parameters<typeof actualizarUnidad>[1];
    }) => actualizarUnidad(uuid, datos),
    ...opciones,
  });
  const borrarUnidad = useMutation({
    mutationFn: (uuid: string) => eliminarUnidad(uuid),
    onSuccess: (resultado) => {
      invalidar();
      // Dice si se borró o solo se ocultó, y por qué (FigJam #15).
      addToast(lineasDelBorrado(resultado).join(" "), resultado.ocultas > 0 ? "info" : "success");
    },
    onError: alFallar,
  });
  /* Varias de una vez (FigJam #9): el resultado lo enseña la pantalla, entero. */
  const borrarUnidades = useMutation({
    mutationFn: (ids: string[]) => eliminarViviendas(ids),
    ...opciones,
  });

  const nuevoDeposito = useMutation({
    mutationFn: (datos: Parameters<typeof crearDeposito>[1]) =>
      crearDeposito(condominioId, datos),
    ...opciones,
  });
  const editarDeposito = useMutation({
    mutationFn: ({
      uuid,
      datos,
    }: {
      uuid: string;
      datos: Parameters<typeof actualizarDeposito>[1];
    }) => actualizarDeposito(uuid, datos),
    ...opciones,
  });
  const borrarDeposito = useMutation({
    mutationFn: (uuid: string) => eliminarDeposito(uuid),
    ...opciones,
  });

  const nuevaPorteria = useMutation({
    mutationFn: (datos: Parameters<typeof crearPorteria>[1]) =>
      crearPorteria(condominioId, datos),
    ...opciones,
  });
  const editarPorteria = useMutation({
    mutationFn: ({
      uuid,
      datos,
    }: {
      uuid: string;
      datos: Parameters<typeof actualizarPorteria>[1];
    }) => actualizarPorteria(uuid, datos),
    ...opciones,
  });
  const borrarPorteria = useMutation({
    mutationFn: (uuid: string) => eliminarPorteria(uuid),
    ...opciones,
  });

  // Niveles de estacionamiento, de uno en uno o varios a la vez (16/11/2026).
  const nuevosNiveles = useMutation({
    mutationFn: (niveles: DatosNivel[]) => crearNiveles(condominioId, niveles),
    ...opciones,
  });
  const editarNivel = useMutation({
    mutationFn: ({ uuid, datos }: { uuid: string; datos: DatosNivel }) => actualizarNivel(uuid, datos),
    ...opciones,
  });
  const borrarNivel = useMutation({
    mutationFn: (uuid: string) => eliminarNivel(uuid),
    ...opciones,
  });

  const nuevoEstacionamiento = useMutation({
    mutationFn: (datos: Parameters<typeof crearEstacionamiento>[1]) =>
      crearEstacionamiento(condominioId, datos),
    ...opciones,
  });
  const editarEstacionamiento = useMutation({
    mutationFn: ({
      uuid,
      datos,
    }: {
      uuid: string;
      datos: Parameters<typeof actualizarEstacionamiento>[1];
    }) => actualizarEstacionamiento(uuid, datos),
    ...opciones,
  });
  const borrarEstacionamiento = useMutation({
    mutationFn: (uuid: string) => eliminarEstacionamiento(uuid),
    ...opciones,
  });

  return {
    torres: query.data?.torres ?? [],
    unidades: query.data?.unidades ?? [],
    depositos: query.data?.depositos ?? ([] as Deposito[]),
    porterias: query.data?.porterias ?? [],
    estacionamientos: query.data?.estacionamientos ?? [],
    niveles: query.data?.niveles ?? [],
    enlaces: query.data?.enlaces ?? { garitasDeTorre: [], nivelesDeTorre: [] },
    cargando: query.isLoading,
    /** Carga, fallo y reintento: sin esto, un fallo se leía como un edificio vacío. */
    estado: estadoDe(query),

    createTower: (datos: Partial<Torre>, construccion?: ConstruccionDeTorre) =>
      esperar(nuevaTorre.mutateAsync({ datos, construccion })),
    updateTower: (uuid: string, datos: Partial<Torre>, enlaces?: EnlacesDeTorre) =>
      esperar(editarTorre.mutateAsync({ uuid, datos, enlaces })),
    deleteTower: (uuid: string) => esperar(borrarTorre.mutateAsync(uuid)),

    /** Devuelve el id: el formulario sigue abierto para asignarle cosas. */
    createUnit: nuevaUnidad.mutateAsync,
    updateUnit: (uuid: string, datos: Parameters<typeof actualizarUnidad>[1]) =>
      esperar(editarUnidad.mutateAsync({ uuid, datos })),
    deleteUnit: (uuid: string) => esperar(borrarUnidad.mutateAsync(uuid)),
    /** El resultado de la base, o null si falló (el aviso ya salió). */
    deleteUnits: (ids: string[]) => borrarUnidades.mutateAsync(ids).then((r) => r, () => null),

    /*
      Estas cuatro devuelven una promesa (13/11/2026): el bloque de la
      vivienda espera a que terminen para enseñar «Asignando…». El error ya
      lo avisa cada mutación; aquí se calla para no repetirlo, y queda `false`.
    */
    createDeposit: (datos: Parameters<typeof nuevoDeposito.mutateAsync>[0]) =>
      esperar(nuevoDeposito.mutateAsync(datos)),
    updateDeposit: (uuid: string, datos: Parameters<typeof actualizarDeposito>[1]) =>
      esperar(editarDeposito.mutateAsync({ uuid, datos })),
    deleteDeposit: (uuid: string) => esperar(borrarDeposito.mutateAsync(uuid)),

    createPorteria: (datos: Parameters<typeof crearPorteria>[1]) =>
      esperar(nuevaPorteria.mutateAsync(datos)),
    updatePorteria: (uuid: string, datos: Parameters<typeof actualizarPorteria>[1]) =>
      esperar(editarPorteria.mutateAsync({ uuid, datos })),
    deletePorteria: (uuid: string) => esperar(borrarPorteria.mutateAsync(uuid)),

    createNiveles: (niveles: DatosNivel[]) => esperar(nuevosNiveles.mutateAsync(niveles)),
    /*
      Desde el formulario de la torre (11/12/2026): devuelven el id de lo
      creado para marcarlo enseguida, o null si falló (el aviso ya salió).
    */
    crearGaritaRapida: (nombre: string) =>
      nuevaPorteria
        .mutateAsync({ nombre, tipo: "entrada_principal" })
        .then((id) => id, () => null),
    crearNivelRapido: (nombre: string, nomenclatura: string) =>
      nuevosNiveles
        .mutateAsync([{ nombre, nomenclatura }])
        .then((ids) => ids[0] ?? null, () => null),
    updateNivel: (uuid: string, datos: DatosNivel) => esperar(editarNivel.mutateAsync({ uuid, datos })),
    deleteNivel: (uuid: string) => esperar(borrarNivel.mutateAsync(uuid)),

    createEstacionamiento: (datos: Parameters<typeof nuevoEstacionamiento.mutateAsync>[0]) =>
      esperar(nuevoEstacionamiento.mutateAsync(datos)),
    updateEstacionamiento: (
      uuid: string,
      datos: Parameters<typeof actualizarEstacionamiento>[1],
    ) => esperar(editarEstacionamiento.mutateAsync({ uuid, datos })),
    deleteEstacionamiento: (uuid: string) => esperar(borrarEstacionamiento.mutateAsync(uuid)),
  };
}
