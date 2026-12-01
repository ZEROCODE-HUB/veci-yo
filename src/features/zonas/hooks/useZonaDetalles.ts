import { tx } from "@/shared/idioma";
import { useUIStore } from "@/stores/ui-store";
import { useMemo, useState } from "react";
import { horarioDelDia, hoyLocalISO } from "../helpers/horarioDelDia";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore, useUbicacionStore } from "@/stores";
import {
  useUnidadesDisponibles,
  useNavegacion,
  useParametros,
  useParametrosDeLaBase,
} from "@/shared/hooks";
import type { ReservaZona } from "@/shared/types";
import { ahora, formatDate } from "@/shared/utils";
import { obtenerOcupacion } from "../services/zonas.repo";
import { OCUPACION_QUERY_KEY, useZonas } from "./useZonas";
import { ocupaLaFranja } from "../services/puestosDeLaZona";
import { estadoDe } from "@/shared/components";

/**
 * Estado y reglas de la pantalla de una zona comun.
 *
 * La pantalla tenia 758 lineas, con veinte `useState`, cuatro `useMemo` y las
 * funciones de parseo de horarios mezcladas con el JSX.
 */

const DAYS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
const normalizeText = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

function parseHorario(horario: string) {
  const match = horario
    .toLowerCase()
    .match(/(\d{1,2})[:\s]*(\d{2})?.*?(?:a|-)\s*(\d{1,2})[:\s]*(\d{2})?/);
  if (!match) return null;
  const from = Number(match[1]) * 60 + Number(match[2] || 0);
  const to = Number(match[3]) * 60 + Number(match[4] || 0);
  if (Number.isNaN(from) || Number.isNaN(to)) return null;
  return { from, to };
}
/**
 * Las horas de inicio dentro del horario de la zona.
 *
 * Era una lista fija de 08:00 a 22:00 para todas: el gimnasio abre a las 06:00
 * y el salon de eventos cierra a las 23:00, asi que la grilla ocultaba horas
 * reservables y ofrecia otras con la zona cerrada.
 *
 * Cada cuanto se ofrece una hora lo decide el edificio
 * (`zona_franja_minutos`): eran medias horas fijas, y un edificio que
 * quisiera horas en punto o cuartos de hora no podia.
 */
export function mediasHoras(
  pasoMin: number,
  apertura?: string,
  cierre?: string,
  /**
   * La hora a partir de la cual se ofrece, en `HH:MM`.
   *
   * Se pasa solo cuando la grilla pinta **hoy** y quien mira no es personal
   * del condominio: a las 18:45 se ofrecia la franja de las 06:00 de hoy y la
   * base la aceptaba (R-15). La base ya no, pero sin esto la pantalla seguiria
   * ofreciendo una franja que va a ser rechazada, que es peor que no
   * ofrecerla.
   *
   * Porteria y administracion no lo pasan: registran usos ya ocurridos, y eso
   * es parte de su trabajo.
   */
  desdeHora?: string,
  /**
   * Cuánto dura una reserva en esta zona, en minutos.
   *
   * La grilla ofrecía empezar hasta media hora antes del cierre, y el
   * formulario solo sabe reservar la duración entera: en una zona de dos
   * horas que cierra a las 22:00, pulsar 20:30, 21:00 o 21:30 abría el
   * formulario **sin hora y sin forma de elegirla** (13/10/2026). Con esto no
   * se ofrece empezar donde la reserva no cabe.
   */
  duracionMin?: number,
): string[] {
  const aMinutos = (hora: string) => {
    const [h, m] = hora.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  if (!apertura || !cierre) return [];
  const desde = Math.max(
    aMinutos(apertura),
    desdeHora ? aMinutos(desdeHora) : 0,
  );
  const hasta = aMinutos(cierre);
  if (hasta <= desde) return [];

  const resultado: string[] = [];
  // El primer paso se alinea con la franja: con medias horas, si son las
  // 18:45, la primera que se ofrece es la de las 19:00, no una a las 18:45.
  const primera = Math.ceil(desde / pasoMin) * pasoMin;
  const ultima = hasta - Math.max(pasoMin, duracionMin ?? pasoMin);
  for (let minuto = primera; minuto <= ultima; minuto += pasoMin) {
    resultado.push(
      `${String(Math.floor(minuto / 60)).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}`,
    );
  }
  return resultado;
}
export function useZonaDetalles() {
  const navigation = useNavegacion();
  // Los departamentos salen de las unidades reales del edificio, no de una
  // lista fija con codigos que no existen.
  const { codigosDe } = useUnidadesDisponibles();
  const parametros = useParametros("ZonaDetalles");
  const zonaId = parametros?.zonaId as string;
  const rol = useAuthStore((state) => state.rolActivo);
  const ubicaciones = useUbicacionStore((state) => state.ubicaciones);
  /*
    Cada cuanto se ofrece una hora, con cuantos dias de adelanto se reserva y
    cuanto dura una reserva cuando la zona no lo dice: los decide el edificio.
    Mientras no han llegado, la pantalla sigue «cargando».
  */
  const parametrosDeLaBase = useParametrosDeLaBase();
  const {
    reservas,
    zonasComunesConfig,
    cargando: cargandoZonas,
    estadoZonas,
    /*
      Lo sigue devolviendo aunque `ZonaDetallesScreen` ya no lo pida: resolver
      una reserva se hace desde la pantalla de administracion (R-37), y esta
      es la del residente. Se deja expuesto porque el hook describe lo que una
      zona permite hacer, no lo que una pantalla concreta usa hoy.
    */
    actualizarEstadoReserva,
    eliminarReserva,
    eliminarReservaAsync,
    cancelandoReserva,
    actualizarPersonaReserva,
    guardarAsistentes,
    guardandoAsistentes,
    enviarComprobante,
    enviandoComprobante,
  } = useZonas();
  // Antes caia a `zonasComunes[0]` -- la piscina inventada -- cuando el id no
  // existia, asi que una zona borrada mostraba los datos de otra.
  const zonaConfig = zonasComunesConfig[zonaId];
  const zona = zonaConfig;
  const cargando = cargandoZonas || !parametrosDeLaBase.listo;
  const reglas = parametrosDeLaBase.listo
    ? {
        franjaMin: parametrosDeLaBase.numero("zona_franja_minutos"),
        diasAdelanto: parametrosDeLaBase.numero("zona_dias_adelanto"),
        duracionMaximaPorDefecto: parametrosDeLaBase.numero(
          "zona_duracion_maxima_por_defecto",
        ),
        cuposPorDefecto: parametrosDeLaBase.numero("zona_cupos_por_defecto"),
      }
    : null;
  /** Lo que dura como mucho una reserva aquí. 0 en la zona = no lo tiene puesto. */
  const duracionMaximaMin = reglas
    ? zonaConfig?.duracionMaximaMin || reglas.duracionMaximaPorDefecto
    : null;
  const esGuardiaAdmin = rol === "guardia" || rol === "administrador";
  const esGuardia = rol === "guardia";
  const costosDeLaZona = zonaConfig as
    | (typeof zonaConfig & { costoReserva?: number; costoLimpieza?: number; montoGarantia?: number })
    | undefined;
  const zonaDePago =
    (costosDeLaZona?.costoReserva ?? 0) +
      (costosDeLaZona?.costoLimpieza ?? 0) +
      (costosDeLaZona?.montoGarantia ?? 0) >
    0;
  const addToast = useUIStore((s) => s.addToast);
  const [dayFilter, setDayFilter] = useState<"hoy" | "manana" | null>("hoy");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [fechaDesde, setFechaDesde] = useState<Date | null>(null);
  const [fechaHasta, setFechaHasta] = useState<Date | null>(null);
  const [datePicker, setDatePicker] = useState<"desde" | "hasta" | null>(null);
  const [deptoReservaOpen, setDeptoReservaOpen] = useState(false);
  const [deptoReserva, setDeptoReserva] = useState("");
  // Lo que anota la portería al reservar por un vecino (Correcciones fila 12).
  const [anotacionesReserva, setAnotacionesReserva] = useState("");
  const [deptoReservaTarget, setDeptoReservaTarget] = useState<{
    horaPre?: string;
    fechaPre?: string;
  } | null>(null);
  const [menuItem, setMenuItem] = useState<ReservaZona | null>(null);
  const [detailItem, setDetailItem] = useState<ReservaZona | null>(null);
  const [deleteItem, setDeleteItem] = useState<ReservaZona | null>(null);
  const [incidenciaItem, setIncidenciaItem] = useState<ReservaZona | null>(
    null,
  );
  const [incidenciaTexto, setIncidenciaTexto] = useState("");
  const [ruleOpen, setRuleOpen] = useState(false);
  /**
   * Las pestañas de la portería en la maqueta: Todos, Aprobada, Pendiente,
   * Cancelada. Lleva la etiqueta con que la app nombra el estado.
   */
  const [filtroEstado, setFiltroEstado] = useState<
    "Aprobado" | "Pendiente" | "Cancelado" | null
  >(null);

  const abrirReserva = (horaPre = "", fechaPre = "") => {
    /*
      La portería no reserva zonas de pago (09/11/2026, Correcciones fila
      12): se dice antes de pedir el departamento.
    */
    if (esGuardia && zonaDePago) {
      addToast(tx("Esta zona es de pago: la reserva la hace la vivienda o la administración."), "info");
      return;
    }
    if (esGuardiaAdmin) {
      setDeptoReserva("");
      setAnotacionesReserva("");
      setDeptoReservaTarget({ horaPre, fechaPre });
      setDeptoReservaOpen(true);
      return;
    }
    navigation.navigate("ZonaReservar", {
      zonaId,
      horaPre,
      fechaPre,
      deptoReserva:
        ubicaciones.find((item) => item.favorito)?.codigo ?? codigosDe()[0] ?? "",
    });
  };

  /*
    Aqui vivian `zoneReservations`, `filtered` y `relevantDays`, y ninguno se
    pintaba. Alimentaban una «Lista de reservas» que la pantalla anunciaba con
    su buscador y sus seis chips de estado y que **no existe**: el valor
    llegaba al componente y nadie lo renderizaba. Lo vio el cliente probando
    los filtros. Con la seccion fuera, el calculo tambien sobra.
  */
  const allZoneReservations = useMemo(
    () => reservas.filter((reservation) => reservation.zonaId === zonaId),
    [reservas, zonaId],
  );

  /**
   * El día que muestra la grilla.
   *
   * La versión anterior no lo tenía: cruzaba **todas** las reservas de la zona
   * contra las franjas sin mirar la fecha, así que una reserva de octubre
   * pintaba ocupada la misma hora de junio.
   */
  const diaDeLaGrilla = useMemo(() => {
    const fecha = ahora();
    if (dayFilter === "manana") fecha.setDate(fecha.getDate() + 1);
    else if (dayFilter !== "hoy" && (fechaDesde || selectedDate))
      return fechaDesde ?? selectedDate!;
    return fecha;
  }, [dayFilter, fechaDesde, selectedDate]);

  const diaISO = `${diaDeLaGrilla.getFullYear()}-${String(
    diaDeLaGrilla.getMonth() + 1,
  ).padStart(2, "0")}-${String(diaDeLaGrilla.getDate()).padStart(2, "0")}`;

  /**
   * Lo que está tomado ese día, incluidas las reservas de los demás.
   *
   * `reserva_zona_lectura` solo entrega las propias, así que sin esto la
   * grilla le decía a cada vecino que estaba todo libre.
   */
  const consultaOcupacion = useQuery({
    queryKey: [...OCUPACION_QUERY_KEY, zonaId, diaISO],
    queryFn: () => obtenerOcupacion(zonaId, diaISO, diaISO),
    enabled: Boolean(zonaId),
  });
  const ocupacion = consultaOcupacion.data ?? [];
  /*
    Mientras no llega --o si falla-- la ocupación vale `[]`, y la grilla pintaba
    todas las franjas libres: «quedan 4 de 4» en una hora llena (13/11/2026).
    La grilla espera a este estado antes de pintar las franjas.
  */
  const estadoOcupacion = estadoDe(consultaOcupacion);

  /** Cuántas reservas caben a la vez: 1 en la piscina, 4 en la lavandería. */
  // Sin parámetros no hay grilla (ver `freeHours`), así que tampoco cupos.
  const cupos = reglas
    ? Math.max(1, zonaConfig?.total ?? reglas.cuposPorDefecto)
    : 0;

  /*
    Si la grilla pinta hoy y quien mira no es porteria ni administracion, no
    se ofrecen las franjas que ya pasaron. La regla vive tambien en la base
    --`reserva_no_en_el_pasado`-- pero una pantalla que ofrece algo que la
    base va a rechazar es peor que una que no lo ofrece.
  */
  // El día **del dispositivo**, igual que `diaISO`. Era `toISOString()`, que
  // es el de Greenwich: de 19:00 a medianoche la grilla de hoy volvía a
  // ofrecer horas pasadas y la de mañana salía recortada.
  const hoyISO = hoyLocalISO();

  // Si ese día abre, y con qué horario.
  const elDia = horarioDelDia({
    diaISO,
    diaDeLaSemana: diaDeLaGrilla.getDay(),
    apertura: zonaConfig?.horarioApertura,
    cierre: zonaConfig?.horarioCierre,
    diasHabilitados: zonaConfig?.diasHabilitados,
    fechasEspeciales: zonaConfig?.fechasEspeciales,
  });

  const desdeHora =
    !esGuardiaAdmin && diaISO === hoyISO
      ? ahora().toTimeString().slice(0, 5)
      : undefined;

  const freeHours = (
    elDia.abre && reglas
      ? mediasHoras(
          reglas.franjaMin,
          elDia.apertura,
          elDia.cierre,
          desdeHora,
          duracionMaximaMin ?? undefined,
        )
      : []
  ).map((hour) => {
    const start = Number(hour.slice(0, 2)) * 60 + Number(hour.slice(3));
    const aMinutos = (hhmm: string) =>
      Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

    const tomadas = ocupacion.filter(
      (franja) =>
        start >= aMinutos(franja.desde) && start < aMinutos(franja.hasta),
    );

    // Las insignias detalladas salen de las reservas que la base entrega:
    // las propias, y todas si quien mira es la administración o la portería.
    const reservations = allZoneReservations.filter((reservation) => {
      /*
        Una reserva cancelada no ocupa nada, y la base ya lo sabe: la excluye
        en `ocupacion_zona()`, de donde sale el contador. La grilla las pintaba
        igual, asi que sobre «quedan 2 de 4» salian tres tarjetas.
      */
      if (filtroEstado === "Cancelado") {
        // La portería las pide a proposito: ahi si se pintan.
        if (reservation.estado !== "Cancelado") return false;
      } else {
        if (!ocupaLaFranja(reservation.estado)) return false;
        if (filtroEstado && reservation.estado !== filtroEstado) return false;
      }
      const parsed = parseHorario(reservation.horario);
      if (!parsed) return false;
      const horarioNormalizado = normalizeText(reservation.horario);
      const reservationDay = DAYS.find((day) =>
        horarioNormalizado.includes(normalizeText(day)),
      );
      // Los horarios con un día explícito pertenecen al listado histórico y
      // no deben ocupar los slots de la grilla, igual que en la web.
      if (reservationDay) return false;
      if (reservation.fecha !== formatDate(diaDeLaGrilla)) return false;
      return start >= parsed.from && start < parsed.to;
    });

    /*
      `ocupacion_zona()` llama propia a toda reserva de la vivienda, y la
      grilla solo lista las que pidió quien mira. La de un huésped de la
      misma vivienda quedaba en tierra de nadie: ni «Ocupado» ni listada, y
      la franja ofrecía «+ Reservar» hasta que la base decía que no (Para
      Claude 120, 28/10/2026).
    */
    const mias = reservations.filter((reservation) => reservation.esMia).length;
    const deTuVivienda = Math.max(
      0,
      tomadas.filter((franja) => franja.propia).length - mias,
    );

    return {
      hour,
      reservations,
      ajenas: tomadas.filter((franja) => !franja.propia).length,
      deTuVivienda,
      libres: Math.max(0, cupos - tomadas.length),
      cupos,
    };
  });

  const openPeople = (item: ReservaZona) => setDetailItem(item);

  // La zona puede no existir: la pantalla se abre con un id de la ruta.
  return {
    // Contexto
    navigation,
    zonaId,
    zona,
    zonaConfig,
    cargando,
    /** Si la carga de las zonas falló: no es lo mismo que «ya no está». */
    falloZonas: Boolean(estadoZonas.fallo),
    reintentarZonas: estadoZonas.reintentar,
    estadoOcupacion,
    rol,
    esGuardiaAdmin,
    esGuardia,
    codigosDe,
    ubicaciones,
    actualizarEstadoReserva,
    eliminarReserva,
    eliminarReservaAsync,
    cancelandoReserva,
    actualizarPersonaReserva,
    guardarAsistentes,
    guardandoAsistentes,
    enviarComprobante,
    enviandoComprobante,

    // Filtros
    filtroEstado, setFiltroEstado,
    dayFilter, setDayFilter,
    selectedDate, setSelectedDate,
    fechaDesde, setFechaDesde,
    fechaHasta, setFechaHasta,
    datePicker, setDatePicker,

    // Modales
    deptoReservaOpen, setDeptoReservaOpen,
    deptoReserva, setDeptoReserva,
    anotacionesReserva, setAnotacionesReserva,
    deptoReservaTarget, setDeptoReservaTarget,
    menuItem, setMenuItem,
    detailItem, setDetailItem,
    deleteItem, setDeleteItem,
    incidenciaItem, setIncidenciaItem,
    incidenciaTexto, setIncidenciaTexto,
    ruleOpen, setRuleOpen,

    // Derivados
    allZoneReservations,
    freeHours,
    /** El dia que esta pintando la grilla. Lo necesita la tira de dias. */
    diaDeLaGrilla,
    /** Por qué ese día no se puede reservar. Vacío si se puede. */
    motivoCerrado: elDia.motivo,
    /** Cuántos días ofrece la tira: el adelanto con que se reserva. */
    diasAdelanto: reglas?.diasAdelanto ?? null,
    /** La duración máxima de una reserva en esta zona, ya resuelta. */
    duracionMaximaMin,

    abrirReserva,
    openPeople,
  };
}
