import { tx } from "@/shared/idioma";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUIStore } from "@/stores/ui-store";
import { useAuthStore } from "@/stores";
import { useUnidadElegidaDelRol } from "@/shared/hooks";
import {
  ESTADO_HACIA_BASE,
  actualizarEstadoVisita,
  actualizarInvitado as actualizarInvitadoRepo,
  actualizarVisita as actualizarVisitaRepo,
  adjuntarFotosVisita,
  crearVisita,
  eliminarVisita,
  horarioDeCheckin,
  marcarLlegadaInvitado,
  obtenerVisitas,
  registrarAnuncio,
  registrarHoraInvitado,
  aceptarTerminosHuesped,
  comprarPaqueteVerificaciones,
  reportarTraSire,
  resolverRevisionManual,
  reintentarVerificacion,
  abrirInformeAntecedentes,
  cambiarFechasDeEstancia,
  quitarPersonaDeEstancia,
  agregarVehiculoDeEstancia,
  type AmbitoVisitas,
  type NuevaVisita,
} from "../services/visitas.repo";
import {
  subirFotoDePorteria,
  verificarEnPorteria,
} from "../services/porteria.repo";
import { fotoEnBase64, olvidarFoto } from "../services/porteriaArchivo";
import { mensajeDeError } from "@/shared/utils/error.util";
import { fueraDeLaFranja } from "../helpers/fueraDeLaFranja";
import { textoDeDias, tocaEseDia } from "../helpers/diasDeTrabajo";
import type { Invitado, VisitaItem } from "@/shared/types";
import { ahora, formatTime } from "@/shared/utils";

export const VISITAS_QUERY_KEY = ["visitas"];

/**
 * Única fuente de verdad de las visitas.
 *
 * Antes existían dos: un store de Zustand con los datos y React Query
 * consultándolo a sí mismo. Ahora los datos viven en Supabase y React Query es
 * la caché; cada mutación invalida la consulta y la lista se refresca sola.
 *
 * Todas las operaciones sobre invitados reciben el uuid del invitado, nunca su
 * posición en el array: borrar o reordenar un invitado ya no puede desplazar
 * silenciosamente los datos de otra persona.
 */
export function useVisitas() {
  const client = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  /*
    El ambito lo decide **el rol con el que se entro**, no la identidad.

    Marcela administra el condominio y ademas es propietaria de la 301: al
    entrar como propietaria veia las visitas de las demas viviendas --en la
    lista de la 301 aparecia una visita de la 205-- porque la consulta pedia
    todo lo que RLS le permite. Es lo que la regla 8 llama «pedir de mas»: la
    politica no filtra por rol activo porque no lo conoce.
  */
  const rolActivo = useAuthStore((s) => s.rolActivo);
  /*
    Las unidades **de las que la persona es miembro**, que vienen en la sesion.

    No las de `useUnidadesDisponibles`: ese hook devuelve todas las del
    condominio --lo dice su propio comentario, y es correcto para lo que hace,
    llenar los desplegables de torre y departamento--. Usarlo aqui dejaba el
    filtro sin efecto, y la 205 seguia saliendo en la lista de la 301. Lo pillo
    el navegador despues de que el typecheck y las pruebas pasaran.
  */
  const ambito: AmbitoVisitas =
    rolActivo === "guardia" || rolActivo === "administrador"
      ? "condominio"
      : "unidad";
  /*
    Las del **rol activo**, no todas las suyas. Laura es inquilina lider de la
    205 y huesped de la 102: al entrar como huesped, su lista enseñaba una
    visita de la 205 con la cabecera diciendo «Torre 1 · 102».
  */
  // Y de esas, la elegida en el selector de arriba: una vivienda cada vez.
  const unidadIds = useUnidadElegidaDelRol();

  const query = useQuery({
    // El ambito y las unidades entran en la clave: al cambiar de rol sin salir
    // de la pantalla, la lista se vuelve a pedir en vez de servir la de antes.
    queryKey: [...VISITAS_QUERY_KEY, ambito, ...unidadIds],
    queryFn: () => obtenerVisitas({ ambito, unidadIds }),
    /*
      Esta lista la cambian **otras personas**: el huésped termina su
      preregistro desde su teléfono y la portería marca la llegada desde el
      suyo. Con los cinco minutos de frescura por defecto, la anfitriona seguía
      leyendo «Huésped por confirmar» con el registro ya cerrado, y no le
      aparecía el reporte al ministerio aunque el huésped hubiera entrado,
      hasta recargar la página (12/10/2026).

      Se vuelve a pedir al entrar en la pantalla, al volver a la pestaña y,
      mientras esté abierta, una vez por minuto.
    */
    staleTime: 15 * 1000,
    refetchOnMount: "always",
    refetchInterval: 60 * 1000,
  });

  /*
    Una visita no solo cambia la lista de visitas.

    Registrar la llegada o la salida mueve tres cosas mas, y ninguna vive bajo
    `["visitas"]`, asi que la pantalla de inicio de la porteria se quedaba
    contando lo de antes: el guardia registraba la entrada, volvia a Inicio y
    seguia leyendo «Programado» y «0 de 1 disponibles» hasta recargar la
    pagina. Un guardia que ve eso vuelve a registrar.

    - `["home", ...]`: el cuadro «Ingresos y salidas» y el trafico del dia.
    - `["condominio", "arquitectura", ...]`: de ahi sale el contador de
      estacionamientos de visita, porque un disparador suelta el cupo al
      terminar la visita --la app no escribe esa fila, y por eso nadie
      invalidaba nada--.
  */
  const invalidar = () => {
    void client.invalidateQueries({ queryKey: VISITAS_QUERY_KEY });
    void client.invalidateQueries({ queryKey: ["home"] });
    void client.invalidateQueries({ queryKey: ["condominio", "arquitectura"] });
    // Una reserva borrada o creada cambia los días tachados del alta.
    void client.invalidateQueries({ queryKey: ["dias-ocupados"] });
  };

  const alFallar = (error: unknown) => {
    addToast(
      mensajeDeError(error, tx("No se pudo guardar el cambio")),
      "error",
    );
  };

  const crear = useMutation({
    mutationFn: (datos: NuevaVisita) => crearVisita(datos),
    onSuccess: invalidar,
    onError: alFallar,
  });

  const cambiarEstado = useMutation({
    mutationFn: ({ uuid, estado }: { uuid: string; estado: string }) =>
      actualizarEstadoVisita(uuid, ESTADO_HACIA_BASE[estado] ?? "programada"),
    onSuccess: invalidar,
    onError: alFallar,
  });

  /*
    Sale de la lista al pulsar «Eliminar», sin esperar a la base ni a releer
    la lista entera: tardaba varios segundos en desaparecer (QA 23/10/2026).
    Si la base lo rechaza, vuelve.
  */
  const eliminar = useMutation({
    mutationFn: (uuid: string) => eliminarVisita(uuid),
    onMutate: async (uuid: string) => {
      await client.cancelQueries({ queryKey: VISITAS_QUERY_KEY });
      const antes = client.getQueriesData<unknown>({ queryKey: VISITAS_QUERY_KEY });
      client.setQueriesData<unknown>({ queryKey: VISITAS_QUERY_KEY }, (lista: unknown) =>
        Array.isArray(lista)
          ? lista.filter((v: { uuid?: string }) => v?.uuid !== uuid)
          : lista,
      );
      return { antes };
    },
    onSuccess: invalidar,
    onError: (error, _uuid, contexto) => {
      for (const [clave, datos] of contexto?.antes ?? []) {
        client.setQueryData(clave, datos);
      }
      alFallar(error);
    },
  });

  const actualizar = useMutation({
    mutationFn: ({
      uuid,
      patch,
    }: {
      uuid: string;
      patch: Parameters<typeof actualizarVisitaRepo>[1];
    }) => actualizarVisitaRepo(uuid, patch),
    onSuccess: invalidar,
    onError: alFallar,
  });

  /*
    Las fotos suben al bucket privado antes de tocar la fila: lo que se guarda
    es la ruta, no la URI local del selector --que en web es un `blob:` de la
    pestaña y muere al recargar--.
  */
  const adjuntarFotos = useMutation({
    mutationFn: ({
      uuid,
      uris,
      momento,
    }: {
      uuid: string;
      uris: string[];
      momento: "ingreso" | "salida";
    }) => adjuntarFotosVisita(uuid, uris, momento),
    // Que se vea que está subiendo (Para Claude 156, 29/10/2026).
    onMutate: () => addToast(tx("Subiendo archivo…"), "info"),
    onSuccess: invalidar,
    onError: alFallar,
  });

  const anunciar = useMutation({
    mutationFn: ({ uuid, anunciada }: { uuid: string; anunciada: boolean }) =>
      registrarAnuncio(uuid, anunciada),
    onSuccess: invalidar,
    onError: alFallar,
  });

  /*
    La porteria marca que alguien llego. Si es un huesped temporal y la vivienda
    tiene horario de check-in, se comprueba la hora y se avisa.

    **Aviso y no bloqueo**, que es el criterio que el cliente ya fijo para el
    aforo: un vuelo se retrasa y la porteria no puede dejar a nadie en la
    puerta. Lo que hace falta es que el guardia lo sepa.

    Va despues de guardar y no antes: la llegada se registra pase lo que pase, y
    si el horario no se puede leer --un corte, un permiso-- se calla, porque un
    aviso que no sale no puede impedir que alguien entre.
  */
  const avisarSiLlegaFueraDeHora = async (visita?: VisitaItem) => {
    if (!visita || visita.tipo !== "huesped-temporal" || !visita.unidadId) {
      return;
    }

    try {
      const { desde, hasta } = await horarioDeCheckin(visita.unidadId);
      if (fueraDeLaFranja(formatTime(ahora()), desde, hasta)) {
        addToast(
          tx`Llega fuera del horario de check-in de esta vivienda (de ${desde!.slice(0, 5)} a ${hasta!.slice(0, 5)})`,
          "error",
        );
      }
    } catch {
      // Sin horario legible no hay nada que avisar.
    }
  };

  /*
    Los interruptores de llegada y salida cambian al instante, sin esperar a la
    base (Para Claude 169, 30/10/2026): tardaban en moverse y parecía que no
    se había pulsado. Si la base lo rechaza, vuelven a como estaban.
  */
  const parcharInvitado = async (invitadoUuid: string, patch: Partial<Invitado>) => {
    await client.cancelQueries({ queryKey: VISITAS_QUERY_KEY });
    const antes = client.getQueriesData<unknown>({ queryKey: VISITAS_QUERY_KEY });
    client.setQueriesData<unknown>({ queryKey: VISITAS_QUERY_KEY }, (lista: unknown) =>
      Array.isArray(lista)
        ? lista.map((v: VisitaItem) =>
            v?.invitados?.some((i) => i.uuid === invitadoUuid)
              ? {
                  ...v,
                  invitados: v.invitados.map((i) =>
                    i.uuid === invitadoUuid ? { ...i, ...patch } : i,
                  ),
                }
              : v,
          )
        : lista,
    );
    return { antes };
  };
  const deshacer = (contexto?: { antes: [readonly unknown[], unknown][] }) => {
    for (const [clave, datos] of contexto?.antes ?? []) client.setQueryData(clave, datos);
  };

  const marcarLlegada = useMutation({
    mutationFn: ({
      invitadoUuid,
      llego,
    }: {
      invitadoUuid: string;
      llego: boolean;
      visita?: VisitaItem;
    }) => marcarLlegadaInvitado(invitadoUuid, llego),
    onMutate: ({ invitadoUuid, llego }) =>
      parcharInvitado(invitadoUuid, {
        llego,
        horaIngreso: llego ? formatTime(ahora()) : undefined,
        ...(llego ? {} : { horaSalida: undefined }),
      }),
    onSuccess: (_datos, variables) => {
      invalidar();
      if (variables.llego) void avisarSiLlegaFueraDeHora(variables.visita);
      /*
        Un permanente que viene un día que no es de los suyos entra igual --el
        KT pide avisar, no bloquear-- pero la portería lo tiene que saber, y
        queda anotado en su asistencia.
      */
      if (
        variables.llego &&
        variables.visita?.tipo === "permanente" &&
        !tocaEseDia(variables.visita.diasTrabajo, ahora())
      ) {
        addToast(
          tx`Hoy no es uno de sus días (viene ${textoDeDias(variables.visita.diasTrabajo)}). Queda anotado.`,
          "info",
        );
      }
    },
    onError: (error, _variables, contexto) => {
      deshacer(contexto);
      alFallar(error);
    },
  });

  const registrarHora = useMutation({
    mutationFn: ({
      invitadoUuid,
      momento,
      hora,
    }: {
      invitadoUuid: string;
      momento: "ingreso" | "salida";
      hora: string;
    }) => registrarHoraInvitado(invitadoUuid, momento, hora),
    onMutate: ({ invitadoUuid, momento, hora }) =>
      parcharInvitado(
        invitadoUuid,
        momento === "salida" ? { horaSalida: hora || undefined } : { horaIngreso: hora || undefined },
      ),
    onSuccess: invalidar,
    onError: (error, _variables, contexto) => {
      deshacer(contexto);
      alFallar(error);
    },
  });

  const editarInvitado = useMutation({
    mutationFn: ({
      invitadoUuid,
      patch,
    }: {
      invitadoUuid: string;
      patch: Parameters<typeof actualizarInvitadoRepo>[1];
    }) => actualizarInvitadoRepo(invitadoUuid, patch),
    onSuccess: invalidar,
    onError: alFallar,
  });

  /**
   * El reporte ante la autoridad de turismo.
   *
   * El botón existía y llamaba a `onUpdateInvitado(index, { traSireReported:
   * true })`: marcaba el estado local y no escribía en ningún sitio. La base
   * comprueba lo que el KT manda —ingreso confirmado por la portería y RNT
   * vigente—, así que aquí solo hay que dejar pasar su mensaje si rechaza.
   */
  const reportarTra = useMutation({
    mutationFn: ({
      invitadoUuid,
      movimiento,
    }: {
      invitadoUuid: string;
      movimiento: "entrada" | "salida";
    }) => reportarTraSire({ invitadoUuid, movimiento }),
    onSuccess: invalidar,
    onError: alFallar,
  });

  /**
   * Los T&C del huésped, y la excepción que el anfitrión asume.
   *
   * Los botones estaban y solo tocaban el estado local: la excepción se
   * perdía al recargar, y con ella el registro de quién la había asumido.
   */
  const aceptarTerminos = useMutation({
    mutationFn: ({
      invitadoUuid,
      porExcepcion,
    }: {
      invitadoUuid: string;
      porExcepcion?: boolean;
    }) => aceptarTerminosHuesped({ invitadoUuid, porExcepcion }),
    onSuccess: (_dato, { porExcepcion }) => {
      if (porExcepcion) addToast(tx("Términos aprobados por excepción, bajo tu responsabilidad."), "success");
      invalidar();
    },
    onError: alFallar,
  });

  /**
   * La decisión del anfitrión cuando la verificación requiere revisión
   * manual. La consulta en sí corre sola al cerrar el preregistro.
   */
  /** Editar la estancia: fechas, personas y vehículos (14/10/2026). */
  const cambiarFechas = useMutation({
    mutationFn: cambiarFechasDeEstancia,
    onSuccess: invalidar,
    onError: alFallar,
  });
  const quitarPersona = useMutation({
    mutationFn: quitarPersonaDeEstancia,
    onSuccess: invalidar,
    onError: alFallar,
  });
  const agregarVehiculo = useMutation({
    mutationFn: agregarVehiculoDeEstancia,
    onSuccess: invalidar,
    onError: alFallar,
  });

  const resolverRevision = useMutation({
    mutationFn: (p: { invitadoUuid: string; aprobar: boolean; nota?: string }) =>
      resolverRevisionManual(p),
    onSuccess: invalidar,
    onError: alFallar,
  });

  const reintentar = useMutation({
    mutationFn: (invitadoUuid: string) => reintentarVerificacion(invitadoUuid),
    onSuccess: invalidar,
    onError: alFallar,
  });

  const comprarPaquete = useMutation({
    mutationFn: ({
      unidadId,
      cantidad,
    }: {
      unidadId: string;
      cantidad: number;
    }) => comprarPaqueteVerificaciones({ unidadId, cantidad }),
    onSuccess: invalidar,
    onError: alFallar,
  });

  /*
    El guardia teclea el numero y **la base dice si coincide**. Antes lo
    decidia la pantalla y aqui solo se anotaba el resultado.
  */
  const verificarDocumento = useMutation({
    mutationFn: ({
      invitadoUuid,
      numero,
    }: {
      invitadoUuid: string;
      numero: string;
    }) => verificarEnPorteria(invitadoUuid, numero),
    onSuccess: invalidar,
    onError: alFallar,
  });

  const fotoDePorteria = useMutation({
    mutationFn: async ({
      invitadoUuid,
      uri,
    }: {
      invitadoUuid: string;
      uri: string;
    }) => {
      try {
        return await subirFotoDePorteria(invitadoUuid, await fotoEnBase64(uri));
      } finally {
        // Se guarde o no: la foto de un documento ajeno no se queda aqui.
        olvidarFoto(uri);
      }
    },
    onSuccess: invalidar,
    onError: alFallar,
  });

  /*
    Las acciones que antes se lanzaban y se olvidaban (`mutate`) devuelven
    ahora la promesa, para que el botón que las pulsa pueda esperar y no
    dejarse pulsar dos veces (13/11/2026, cliente: «no hay estados de carga»).
    Resuelve `true` si se guardó y `false` si no: nunca rechaza, porque el
    aviso del fallo ya lo da `alFallar` y quien no espera no deja una promesa
    rechazada sin atender.
  */
  const esperar = (promesa: Promise<unknown>): Promise<boolean> =>
    promesa.then(
      () => true,
      () => false,
    );

  return {
    items: query.data ?? [],
    cargando: query.isLoading,
    error: query.error,
    refrescar: query.refetch,

    crearVisita: crear.mutate,
    creando: crear.isPending,
    actualizarEstado: (uuid: string, estado: string) =>
      esperar(cambiarEstado.mutateAsync({ uuid, estado })),
    cambiandoEstado: cambiarEstado.isPending,
    /** Espera a la base: la pantalla dice «Eliminando…» y después el resultado (Para Claude 110). */
    eliminarVisita: (uuid: string) => eliminar.mutateAsync(uuid),
    eliminandoVisita: eliminar.isPending,
    actualizarVisita: (
      uuid: string,
      patch: Parameters<typeof actualizarVisitaRepo>[1],
    ) => esperar(actualizar.mutateAsync({ uuid, patch })),
    actualizandoVisita: actualizar.isPending,
    /** La misma, esperando a que termine: para «Editar la reserva». */
    actualizarVisitaAsync: (
      uuid: string,
      patch: Parameters<typeof actualizarVisitaRepo>[1],
    ) => actualizar.mutateAsync({ uuid, patch }),
    registrarAnuncio: (uuid: string, anunciada: boolean) =>
      esperar(anunciar.mutateAsync({ uuid, anunciada })),
    anunciando: anunciar.isPending,
    adjuntarFotosVisita: (
      uuid: string,
      uris: string[],
      momento: "ingreso" | "salida",
    ) => adjuntarFotos.mutate({ uuid, uris, momento }),
    /** Qué fotos se están subiendo ahora (ingreso o salida), o null. */
    subiendoFotos: adjuntarFotos.isPending ? (adjuntarFotos.variables?.momento ?? null) : null,

    marcarLlegadaInvitado: (
      invitadoUuid: string,
      llego: boolean,
      visita?: VisitaItem,
    ) =>
      marcarLlegada.mutate({ invitadoUuid, llego, visita }),
    registrarHoraInvitado: (
      invitadoUuid: string,
      momento: "ingreso" | "salida",
      hora: string,
    ) => registrarHora.mutate({ invitadoUuid, momento, hora }),
    verificarEnPorteria: (invitadoUuid: string, numero: string) =>
      verificarDocumento.mutateAsync({ invitadoUuid, numero }),
    /** Devuelve la ruta de la foto guardada, para enseñar cómo quedó. */
    subirFotoDePorteria: (invitadoUuid: string, uri: string): Promise<string> =>
      fotoDePorteria.mutateAsync({ invitadoUuid, uri }),
    aceptarTerminos: async (invitadoUuid: string, porExcepcion = false) => {
      await aceptarTerminos.mutateAsync({ invitadoUuid, porExcepcion });
    },
    resolverRevision: (invitadoUuid: string, aprobar: boolean, nota?: string) =>
      resolverRevision.mutateAsync({ invitadoUuid, aprobar, nota }),
    resolviendoRevision: resolverRevision.isPending,
    reintentarVerificacion: (invitadoUuid: string) => reintentar.mutateAsync(invitadoUuid),
    abrirInformeAntecedentes,
    cambiarFechasDeEstancia: cambiarFechas.mutateAsync,
    quitarPersonaDeEstancia: quitarPersona.mutateAsync,
    agregarVehiculoDeEstancia: agregarVehiculo.mutateAsync,
    editandoEstancia:
      cambiarFechas.isPending || quitarPersona.isPending || agregarVehiculo.isPending,
    comprarPaquete: (unidadId: string, cantidad: number) =>
      esperar(comprarPaquete.mutateAsync({ unidadId, cantidad })),
    comprandoPaquete: comprarPaquete.isPending,
    reportarTraSire: (
      invitadoUuid: string,
      movimiento: "entrada" | "salida",
    ) => esperar(reportarTra.mutateAsync({ invitadoUuid, movimiento })),
    reportandoTraSire: reportarTra.isPending,
    actualizarInvitado: (
      invitadoUuid: string,
      patch: Parameters<typeof actualizarInvitadoRepo>[1],
    ) => esperar(editarInvitado.mutateAsync({ invitadoUuid, patch })),
    actualizandoInvitado: editarInvitado.isPending,
  };
}
