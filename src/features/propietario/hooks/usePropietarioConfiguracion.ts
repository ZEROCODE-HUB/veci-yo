
import { tx } from "@/shared/idioma";
import { residentesDeLaLista } from "../services/residentesActuales";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import { useUnidadActiva } from "@/shared/hooks";
import { estadoDe, juntarCargas } from "@/shared/components";
import {
  cambiarPermisoDeVisitas,
  cambiarVisibilidad,
  declararseResidente,
  designarPrimario,
  hayInquilinoLiderActivo,
  quitarAnfitrionPrimario,
  rentaCortaEnMarcha,
  viviendaEnAlquiler,
  obtenerResidentes,
  quitarDeLaVivienda,
  type ResidenteDeUnidad,
} from "../services/residentes.repo";
import { mensajeDeError } from "@/shared/utils/error.util";
import { obtenerAlojamiento } from "../services/suscripcion.repo";

/**
 * Quién vive en la vivienda que se está configurando.
 *
 * Salía de `propietario-store`, un store de Zustand con **tres personas
 * inventadas** escritas a mano —"Alberto Manual", con la errata, y dos más con
 * cédulas ficticias— y con toda la lógica de anfitrión primario,
 * administrador primario y declaración de residencia resuelta en memoria. Se
 * perdía al recargar, y `es_residente` decide de verdad qué anuncios y qué
 * grupos de chat le llegan a cada quien.
 *
 * El bloque de arriba de la pantalla es **uno mismo**; la lista de abajo, los
 * demás. Antes no hacía falta distinguirlos porque el propietario no estaba en
 * la lista: no estaba en ningún sitio.
 */
export const RESIDENTES_UNIDAD_KEY = ["propietario", "residentes-unidad"];

export function usePropietarioConfiguracion() {
  const queryClient = useQueryClient();
  const usuarioId = useAuthStore((s) => s.usuarioId ?? "");
  const rolActivo = useAuthStore((s) => s.rolActivo);
  const addToast = useUIStore((s) => s.addToast);
  const unidad = useUnidadActiva();
  const unidadId = unidad?.unidadId ?? "";

  const query = useQuery({
    queryKey: [...RESIDENTES_UNIDAD_KEY, unidadId],
    queryFn: () => obtenerResidentes(unidadId),
    enabled: Boolean(unidadId),
  });

  /*
    Como decide la vivienda las visitas de sus huespedes. Con «aprobar huesped
    por huesped» la lista enseña, en cada huesped, la casilla para habilitarlo.
  */
  const alojamiento = useQuery({
    queryKey: ["propietario", "alojamiento", unidadId],
    queryFn: () => obtenerAlojamiento(unidadId),
    enabled: Boolean(unidadId),
  });
  const apruebaHuespedPorHuesped =
    alojamiento.data?.visitasDeHuespedes === "aprobar-cada-uno";

  /*
    Con la renta corta dada de baja, el anfitrión primario ya no impide ser
    residente y la marca se puede quitar (29/10/2026).
  */
  const enMarcha = useQuery({
    queryKey: ["propietario", "renta-corta-en-marcha", unidadId],
    queryFn: () => rentaCortaEnMarcha(unidadId),
    enabled: Boolean(unidadId),
  });

  // Mientras se alquila (o le quedan huéspedes) nadie es residente (D-70).
  const enAlquiler = useQuery({
    queryKey: ["propietario", "vivienda-en-alquiler", unidadId],
    queryFn: () => viviendaEnAlquiler(unidadId),
    enabled: Boolean(unidadId),
  });

  /*
    Con un inquilino líder activo, el propietario no vuelve a ser residente
    hasta quitarlo (17/11/2026; la base lo sujeta).
  */
  const conInquilinoLider = useQuery({
    queryKey: [...RESIDENTES_UNIDAD_KEY, "inquilino-lider", unidadId, usuarioId],
    queryFn: () => hayInquilinoLiderActivo(unidadId, usuarioId),
    enabled: Boolean(unidadId),
  });

  const quitarAnfitrion = useMutation({
    mutationFn: (membresiaId: string) => quitarAnfitrionPrimario(membresiaId),
    onSuccess: () => refrescar(),
    onError: (error) => avisar(error, tx("No se pudo quitar la marca de anfitrión")),
  });

  const permisoVisitas = useMutation({
    mutationFn: ({ membresiaId, permitir }: { membresiaId: string; permitir: boolean }) =>
      cambiarPermisoDeVisitas(membresiaId, permitir),
    onSuccess: () => refrescar(),
    onError: (error) => avisar(error, tx("No se pudo guardar")),
  });

  const todos = query.data ?? [];
  const yo = todos.find((r) => r.usuarioId === usuarioId) ?? null;

  // La regla vive en `residentesDeLaLista`, con su prueba.
  const residentes = residentesDeLaLista(todos, usuarioId, rolActivo);

  const refrescar = () =>
    queryClient.invalidateQueries({ queryKey: RESIDENTES_UNIDAD_KEY });

  const avisar = (error: unknown, respaldo: string) =>
    addToast(mensajeDeError(error, respaldo), "error");

  const designar = useMutation({
    mutationFn: ({
      membresiaId,
      cual,
    }: {
      membresiaId: string;
      cual: "anfitrion" | "administrador";
    }) => designarPrimario(membresiaId, cual),
    onSuccess: refrescar,
    onError: (error) => avisar(error, tx("No se pudo designar")),
  });

  const declarar = useMutation({
    mutationFn: (valor: boolean) => declararseResidente(unidadId, valor),
    onSuccess: () => {
      void refrescar();
      // El menú de la vivienda sale de la sesión: se relee al momento.
      void useAuthStore.getState().refrescarContexto();
    },
    onError: (error) => avisar(error, tx("No se pudo guardar la declaración")),
  });

  const visibilidad = useMutation({
    mutationFn: ({
      membresiaId,
      cambios,
    }: {
      membresiaId: string;
      cambios: Parameters<typeof cambiarVisibilidad>[1];
    }) => cambiarVisibilidad(membresiaId, cambios),
    onSuccess: refrescar,
    onError: (error) => avisar(error, tx("No se pudo cambiar la visibilidad")),
  });

  const quitar = useMutation({
    mutationFn: (membresiaId: string) => quitarDeLaVivienda(membresiaId),
    onSuccess: () => {
      refrescar();
      addToast(tx("Se dio de baja de la vivienda"), "success");
    },
    onError: (error) =>
      avisar(error, tx("No se pudo dar de baja a esa persona")),
  });

  /*
    Mientras llegan, los valores por defecto afirmaban cosas: «Residentes
    actuales (0)», «No residente» con el interruptor apagado y la renta corta
    «en marcha» (13/11/2026). La pantalla espera a tenerlos.
  */
  const cargaResidentes = estadoDe(query);
  const cargaDelPropietario = juntarCargas(
    cargaResidentes,
    estadoDe(enMarcha),
    estadoDe(enAlquiler),
    estadoDe(conInquilinoLider),
  );
  const cargaDeLaLista = juntarCargas(cargaResidentes, estadoDe(alojamiento));

  return {
    cargaDelPropietario,
    cargaDeLaLista,
    /**
     * Qué control se está guardando, para que gire solo ese y no se pulse dos
     * veces: «anfitrion:<membresía>», «administrador:<membresía>» o
     * «visitas:<membresía>».
     */
    pendiente: designar.isPending
      ? `${designar.variables?.cual}:${designar.variables?.membresiaId}`
      : quitarAnfitrion.isPending
        ? `anfitrion:${quitarAnfitrion.variables}`
        : permisoVisitas.isPending
          ? `visitas:${permisoVisitas.variables?.membresiaId}`
          : null,
    declarando: declarar.isPending,
    quitando: quitar.isPending,
    apruebaHuespedPorHuesped,
    cambiarPermisoDeVisitas: (membresiaId: string, permitir: boolean) =>
      permisoVisitas.mutate({ membresiaId, permitir }),
    cargando: query.isLoading,
    /** Los demás; uno mismo va aparte, en el bloque de arriba. */
    residentes,
    /** La propia membresía en esta vivienda, si la hay. */
    yo,
    propietarioAnfitrionPrimario: yo?.esAnfitrionPrimario ?? false,
    propietarioAdministradorPrimario: yo?.esAdministradorPrimario ?? false,
    /**
     * Si uno se declara residente de esta vivienda. Era un mapa
     * `correo -> boolean` en memoria, lo que además usaba el correo como clave
     * de identidad, que la regla 3 prohíbe.
     */
    esResidente: yo?.esResidente ?? false,

    /** Si la vivienda se alquila por noches ahora (activa y sin baja). */
    rentaCortaEnMarcha: enMarcha.data ?? true,
    /** Se alquila por noches o le quedan reservas: no se puede ser residente. */
    viviendaEnAlquiler: enAlquiler.data ?? false,
    /** Hay un inquilino líder activo (que no es uno mismo): no se puede volver a ser residente. */
    hayInquilinoLider: conInquilinoLider.data ?? false,
    quitarAnfitrionPrimario: (membresiaId: string) => quitarAnfitrion.mutate(membresiaId),
    setAnfitrionPrimario: (membresiaId: string) =>
      designar.mutate({ membresiaId, cual: "anfitrion" }),
    setAdministradorPrimario: (membresiaId: string) =>
      designar.mutate({ membresiaId, cual: "administrador" }),
    /** Sobre uno mismo: nadie dice dónde vive su vecino. */
    /*
      Devuelven la promesa: la ventana de confirmación se queda abierta con el
      botón girando hasta que se guardó, y si falla sigue ahí (el aviso del
      error lo da el `onError`).
    */
    togglePropietarioResidente: (valor: boolean) => declarar.mutateAsync(valor),
    cambiarVisibilidad: (
      membresiaId: string,
      cambios: Parameters<typeof cambiarVisibilidad>[1],
    ) => visibilidad.mutate({ membresiaId, cambios }),
    eliminarResidente: (membresiaId: string) => quitar.mutateAsync(membresiaId),
    guardando:
      designar.isPending ||
      quitarAnfitrion.isPending ||
      declarar.isPending ||
      visibilidad.isPending ||
      quitar.isPending,
  };
}

export type { ResidenteDeUnidad };
