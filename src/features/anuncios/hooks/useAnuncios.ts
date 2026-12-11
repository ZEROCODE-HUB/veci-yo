import { tx } from "@/shared/idioma";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/shared/services/supabase";
import { esParaElRol } from "@/shared/utils/audienciaPorRol";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores";
import { useUIStore } from "@/stores/ui-store";
import { useCondominioActivo, useUnidadActiva } from "@/shared/hooks";
import { useLista } from "@/shared/hooks/useLista";
import { formatDateInput } from "@/shared/utils";
import { audienciaDe, parseAnuncioDate } from "../helpers/anuncios.helpers";
import { nombreDeVecino } from "@/shared/services/nombreDeVecino";
import {
  crearAnuncio,
  detalleVotacion,
  eliminarAnuncio,
  misVotos,
  obtenerAnuncios,
  participacionPorTorre,
  pendientesVotacion,
  resultadoDeEncuesta,
  votar,
  type NuevoAnuncio,
} from "../services/anuncios.repo";
import type { Anuncio, AnunciosFiltros } from "../types/anuncios";
import { mensajeDeError } from "@/shared/utils/error.util";
import { estadoDe } from "@/shared/components";

export const anunciosQueryKey = ["anuncios"] as const;

export function useAnuncios() {
  const rolActivo = useAuthStore((state) => state.rolActivo);
  const queryClient = useQueryClient();

  const condominioId = useCondominioActivo() ?? "";
  /*
    Las viviendas ya no se leen aqui: desde el 05/10/2026 el voto pertenece a
    **una** vivienda concreta --quien tiene dos vota dos veces-- asi que cual
    lo decide quien llama, que es la pantalla del detalle. Antes se mandaba
    `unidades[0]` y la segunda vivienda se quedaba sin voz.
  */
  const addToast = useUIStore((s) => s.addToast);
  // La categoría llega como código; se busca también por su nombre.
  const { etiquetaDe: nombreDeCategoria } = useLista("categorias_de_anuncio");
  const edificio = useCondominioActivo() ?? "";

  const query = useQuery({
    queryKey: [...anunciosQueryKey, edificio],
    queryFn: () => obtenerAnuncios(edificio),
    enabled: Boolean(edificio),
  });

  const [filtros, setFiltros] = useState<AnunciosFiltros>({
    search: "",
    fechaDesde: null,
    fechaHasta: null,
    categoria: "",
    encuestaActiva: false,
  });

  const invalidar = () =>
    void queryClient.invalidateQueries({ queryKey: anunciosQueryKey });

  /*
    Al momento (Para Claude 159, 29/10/2026): una publicación borrada o nueva
    cambia la lista sin salir de la pantalla. Un canal por pantalla montada.
  */
  const canalId = useRef(`anuncios-${Math.random().toString(36).slice(2)}`);
  useEffect(() => {
    const canal = supabase
      .channel(canalId.current)
      .on("postgres_changes", { event: "*", schema: "public", table: "publicacion" }, () => {
        void queryClient.invalidateQueries({ queryKey: anunciosQueryKey });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [queryClient]);
  /*
    El respaldo es por mutacion. Antes era uno solo --«No se pudo guardar el
    anuncio»-- compartido por publicar, borrar y votar, asi que al votar dos
    veces la misma opcion el aviso hablaba de un anuncio.
  */
  const alFallar = (respaldo: string) => (error: unknown) =>
    addToast(mensajeDeError(error, respaldo), "error");

  const mutation = useMutation({
    mutationFn: (datos: Omit<NuevoAnuncio, "condominioId">) =>
      crearAnuncio({ ...datos, condominioId }),
    onSuccess: invalidar,
    onError: alFallar(tx("No se pudo publicar el anuncio")),
  });

  const emitirVoto = useMutation({
    mutationFn: ({
      publicacionUuid,
      opcionUuid,
      unidadId,
    }: {
      publicacionUuid: string;
      opcionUuid: string;
      /** Por cuál de mis viviendas. Sin ninguna --portería, administración-- va vacío. */
      unidadId?: string;
    }) => votar(publicacionUuid, opcionUuid, unidadId),
    onSuccess: invalidar,
    onError: alFallar(tx("No se pudo registrar tu voto")),
  });

  const borrar = useMutation({
    mutationFn: (uuid: string) => eliminarAnuncio(uuid),
    onSuccess: invalidar,
    onError: alFallar(tx("No se pudo eliminar el anuncio")),
  });

  const anuncios = useMemo(
    () =>
      (query.data ?? []).filter((anuncio: Anuncio) => {
        const search = filtros.search.toLowerCase();
        const matchSearch =
          !search ||
          anuncio.titulo.toLowerCase().includes(search) ||
          nombreDeCategoria(anuncio.categoria).toLowerCase().includes(search) ||
          anuncio.descripcion.toLowerCase().includes(search);
        const matchCategoria =
          !filtros.categoria || anuncio.categoria === filtros.categoria;
        const matchEncuesta = !filtros.encuestaActiva || anuncio.votacion;
        // Solo lo que es para el rol con el que se entra (Para Claude 158).
        const matchAudiencia =
          esParaElRol(audienciaDe(anuncio), rolActivo) &&
          (rolActivo !== "huesped-temporal" || !anuncio.votacion);
        /*
          «Fecha desde» y «Fecha hasta» se guardaban en el filtro y aquí no
          se miraban: se elegían y la lista no cambiaba (13/10/2026). Se
          compara el día de publicación, en `yyyy-MM-dd`, que ordena como
          texto.
        */
        const dia = anuncio.fechaPublicada
          ? formatDateInput(parseAnuncioDate(anuncio.fechaPublicada))
          : "";
        const matchDesde =
          !filtros.fechaDesde ||
          (dia !== "" && dia >= formatDateInput(filtros.fechaDesde));
        const matchHasta =
          !filtros.fechaHasta ||
          (dia !== "" && dia <= formatDateInput(filtros.fechaHasta));
        return (
          matchSearch &&
          matchCategoria &&
          matchEncuesta &&
          matchAudiencia &&
          matchDesde &&
          matchHasta
        );
      }),
    [filtros, query.data, rolActivo, nombreDeCategoria],
  );

  const updateFiltro = <K extends keyof AnunciosFiltros>(
    key: K,
    value: AnunciosFiltros[K],
  ) => setFiltros((current) => ({ ...current, [key]: value }));
  return {
    ...query,
    /** Carga y fallo de la lista (13/11/2026): no tenía ni espera ni vacío. */
    carga: estadoDe(query),
    anuncios,
    filtros,
    updateFiltro,
    publicarAnuncio: mutation.mutate,
    eliminando: borrar.isPending,
    eliminarAnuncioAsync: borrar.mutateAsync,
    publicando: mutation.isPending,
    votar: (publicacionUuid: string, opcionUuid: string, unidadId?: string) =>
      emitirVoto.mutate({ publicacionUuid, opcionUuid, unidadId }),
    votando: emitirVoto.isPending,
    eliminarAnuncio: (uuid: string) => borrar.mutate(uuid),
  };
}

/**
 * Detalle de un anuncio.
 *
 * El detalle nominal y los pendientes se consultan aparte porque la base decide
 * si corresponde devolverlos: si la votacion es secreta o quien mira no
 * administra, vienen vacios y la pantalla no muestra nombres.
 */
export function useAnuncioDetalle(uuid: string) {
  const unidadesDeLaSesion = useAuthStore((s) => s.unidades);
  const rolActivo = useAuthStore((s) => s.rolActivo);
  const condominioId = useCondominioActivo() ?? "";
  const unidadActiva = useUnidadActiva();

  const anuncios = useQuery({
    queryKey: [...anunciosQueryKey, condominioId],
    queryFn: () => obtenerAnuncios(condominioId),
    enabled: Boolean(condominioId),
  });

  const nominal = useQuery({
    queryKey: [...anunciosQueryKey, uuid, "detalle"],
    queryFn: () => detalleVotacion(uuid),
    enabled: Boolean(uuid),
  });

  const pendientes = useQuery({
    queryKey: [...anunciosQueryKey, uuid, "pendientes"],
    queryFn: () => pendientesVotacion(uuid),
    enabled: Boolean(uuid),
  });

  const votosPropios = useQuery({
    queryKey: [...anunciosQueryKey, uuid, "mi-voto"],
    queryFn: () => misVotos(uuid),
    enabled: Boolean(uuid),
  });

  /*
    El resultado lo calcula la base (17/11/2026): cuenta, pesa y dice si se
    aprueba. Cuelga de la misma clave, así que votar lo refresca.
  */
  const resultado = useQuery({
    queryKey: [...anunciosQueryKey, uuid, "resultado"],
    queryFn: () => resultadoDeEncuesta(uuid),
    enabled: Boolean(uuid),
  });

  // Por torre, solo para la administración: a otros la base les da vacío.
  const porTorre = useQuery({
    queryKey: [...anunciosQueryKey, uuid, "por-torre"],
    queryFn: () => participacionPorTorre(uuid),
    enabled: Boolean(uuid) && rolActivo === "administrador",
  });

  /*
    Se vota **por vivienda**: quien tiene dos vota dos veces, una por cada una.
    Lo decidio el cliente el 05/10/2026.

    Las viviendas salen de la sesion --`unidades`-- y no de
    `useUnidadesDisponibles`, que devuelve **todas las del condominio**: eso ya
    se equivoco una vez y dejo un filtro que no filtraba nada.
  */
  const anuncio = (anuncios.data ?? []).find((item: Anuncio) => item.uuid === uuid);
  const votos = votosPropios.data ?? [];
  /*
    Como portería o administración se vota como persona, sin vivienda, aunque
    se tenga una (29/10/2026): votar por la vivienda es votar como vecino.
  */
  const votaComoPersona = rolActivo === "guardia" || rolActivo === "administrador";
  const mias = votaComoPersona
    ? []
    : unidadesDeLaSesion.filter((u) => u.condominioId === condominioId);
  const yaVotaron = new Set(votos.map((v) => v.unidadId).filter(Boolean));
  /*
    En una encuesta de **varias opciones** la vivienda no «termina» de votar
    al elegir la primera: puede seguir marcando. Se la sacaba de la lista
    igual, así que la segunda opción viajaba **sin vivienda** --un voto
    suelto, de persona, que cuenta aparte-- y la pantalla decía «puedes
    elegir más de una» (13/10/2026).

    Ahí vota la vivienda elegida arriba, y para votar por la otra se cambia
    de vivienda. En la de una sola opción sigue como estaba: las que faltan.
  */
  const esMultiple = Boolean(anuncio?.votacionMultiple);
  const laElegida =
    mias.find((u) => u.unidadId === unidadActiva?.unidadId) ?? mias[0];
  /*
    «Cada residente» (17/11/2026): vota la persona, una vez, por la vivienda
    que tenga elegida --la vivienda solo dice que está en la audiencia--.
    Quien tiene dos no vota dos veces; la base lo sujeta igual.
  */
  const votaLaPersona = resultado.data?.quienVota === "residente";
  const pendientesMias = votaLaPersona
    ? laElegida && (esMultiple || votos.length === 0)
      ? [laElegida]
      : []
    : esMultiple
      ? laElegida
        ? [laElegida]
        : []
      : mias.filter((u) => !yaVotaron.has(u.unidadId));
  // Lo que ya marcó la vivienda que vota, no todo lo que marqué con todas.
  const votosALaVista =
    esMultiple && laElegida && !votaLaPersona
      ? votos.filter((v) => v.unidadId === laElegida.unidadId)
      : votos;

  return {
    data: anuncio,
    isLoading: anuncios.isLoading,
    /*
      Una red caída se leía «No se encontró el anuncio» (13/11/2026): el fallo
      y el «no existe» son cosas distintas.
    */
    carga: estadoDe(anuncios),
    /*
      Lo que ya votó esta persona. Hasta que llega, `misOpciones` y
      `viviendasPorVotar` están vacías y la pantalla dejaba votar otra vez una
      encuesta de una sola opción: la base lo rechazaba con un aviso rojo
      (13/11/2026). La votación espera a esto.
    */
    cargaMisVotos: estadoDe(votosPropios),
    detalleNominal: nominal.data ?? [],
    /*
      La unidad **y** el propietario. Se quedaba solo con la unidad, asi que
      «No votaron» era una lista de numeros y la administracion no sabia a
      quien llamar --que es justo para lo que se mira--. Lo pidio el cliente el
      02/10/2026: el depto junto al nombre, no en su lugar.
    */
    pendientes: (pendientes.data ?? []).map((p) =>
      nombreDeVecino(p.propietario, p.unidad),
    ),
    yaVote: votosALaVista.length > 0,
    misOpciones: votosALaVista.map((v) => v.opcionUuid),
    /** Tiene vivienda aquí: su voto va siempre por una, nunca suelto. */
    votaPorVivienda: mias.length > 0,
    /**
     * Mis viviendas que todavia no han votado. Vacio si ya votaron todas, o si
     * no tengo ninguna --la porteria y la administracion votan como persona--.
     */
    viviendasPorVotar: pendientesMias.map((u) => ({
      unidadId: u.unidadId,
      codigo: u.codigo,
    })),
    /**
     * Cuantas viviendas mias hay en este edificio. Con una, no se dice nada.
     * Si vota cada residente, la persona vota una vez: cuenta como una.
     */
    cuantasViviendas: votaLaPersona ? Math.min(1, mias.length) : mias.length,
    /** El resultado según la base. Null si aún no llega o no se ve. */
    resultado: resultado.data ?? null,
    cargaResultado: estadoDe(resultado),
    /** Participación por torre (solo la administración la recibe). */
    participacionPorTorre: porTorre.data ?? [],
  };
}
