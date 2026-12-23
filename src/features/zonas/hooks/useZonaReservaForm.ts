import { tx } from "@/shared/idioma";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ZonaComun } from "@/shared/types";
import {
  construirReservaZonaSchema,
  participantTypes,
  type ReservaZonaFormData,
} from "../schemas";
import { useZonas } from "./useZonas";
import { useComprobantesEnZonas } from "./useComprobantesEnZonas";
import { useParametrosDeLaBase, useUnidadesDisponibles } from "@/shared/hooks";
import { useUIStore } from "@/stores/ui-store";
import { horasMaximas, nombresParaSumar } from "../helpers";
import { cuentaDeAcompanantes } from "../services/acompanantes";
import {
  cuantosAsistentes,
  opcionesDeAsistentes,
  SOLO_YO,
} from "../services/asistentes";
import { useMiAlojamiento } from "@/features/huesped/hooks/useMiAlojamiento";
import { frasede, loQueFalta } from "../services/loQueFalta";
import {
  CUALQUIERA,
  etiquetaDelPuesto,
  numeroDelPuesto,
  puestosDisponibles,
  puestosOcupados,
} from "../services/puestosDeLaZona";
import {
  enviarComprobante,
  franjas,
  nombresDeMiEstancia,
  obtenerOcupacion,
  resolverReserva,
} from "../services/zonas.repo";
import { useAuthStore } from "@/stores/auth-store";
import { useCondominioActivo } from "@/shared/hooks";
import type { ArchivoElegido } from "@/shared/services/archivos";
import { OCUPACION_QUERY_KEY } from "./useZonas";
import { ahora, formatDate, formatDateInput } from "@/shared/utils";
import { estadoDe } from "@/shared/components";
import { useUnidadActiva } from "@/shared/hooks";
import { obtenerPersonasDeUnidad } from "@/features/propietario/services/invitacionesUnidad.repo";

/** Lo que se enseña al terminar de reservar (18/11/2026: la tarjeta de la reserva). */
export interface ReservaHecha {
  depto: string;
  hora: string;
  reservaNum: string;
  /** Que puesto toco. Nulo en las zonas de un solo puesto. */
  puesto: number | null;
  /** «Parrilla Terraza · N°2», o vacío si la zona tiene uno solo. */
  puestoNombre: string;
  zona: string;
  pendiente: boolean;
  /** «25/09/2026». */
  fecha: string;
  /** Contando a quien reserva. */
  personas: number;
  /** Zona de pago sin el comprobante todavía: hay que adjuntarlo. */
  faltaComprobante: boolean;
  /** Horas para adjuntarlo. 0 = sin plazo. */
  plazoAdjuntoMinutos: number;
}

interface UseZonaReservaFormParams {
  zona: ZonaComun;
  rol: string | null;
  initialHour?: string;
  initialDate?: string;
  initialDepartment?: string;
  /** Lo anotado por la portería en el modal del departamento (fila 12). */
  initialComments?: string;
  onSuccess?: (result: ReservaHecha) => void;
}

export function useZonaReservaForm({
  zona,
  rol,
  initialHour,
  initialDate,
  initialDepartment,
  initialComments,
  onSuccess,
}: UseZonaReservaFormParams) {
  const { resolver: resolverUnidad } = useUnidadesDisponibles();
  const addToast = useUIStore((st) => st.addToast);
  const { agregarReserva, creandoReserva, zonasComunesConfig } = useZonas();
  /*
    Lo que va después de crear la reserva --subir el comprobante y, si el
    guardia puede, aprobarla-- también es «guardando» (Para Claude 207,
    03/11/2026). Antes el botón volvía a estar libre al crearse la fila y la
    confirmación llegaba segundos después, al terminar de subir la foto, sin
    que nada dijera que seguía trabajando.
  */
  const [terminando, setTerminando] = useState<null | "comprobante" | "aprobando">(null);
  // Antes, si la zona no estaba en el store se caia a `zonasComunesConfigInit`,
  // ocho zonas inventadas con sus horarios y reglas. Si la zona no esta, no hay
  // configuracion que inventar.
  const zonaConfig = zonasComunesConfig[zona.id];
  /*
    Lo que la zona no dice lo pone el edificio. `ZonaReservaForm` no monta
    este hook hasta que los parámetros llegaron, así que aquí ya están.
    Antes cada respaldo era un número distinto: 60 minutos aquí, 120 en las
    franjas y 240 al crear la zona; 4 puestos aquí y 1 en el resto.
  */
  const parametrosDeLaBase = useParametrosDeLaBase();
  const duracionPorDefecto = parametrosDeLaBase.numero(
    "zona_duracion_maxima_por_defecto",
  );
  const franjaMin = parametrosDeLaBase.numero("zona_franja_minutos");
  const cuposPorDefecto = parametrosDeLaBase.numero("zona_cupos_por_defecto");
  /** Cuántos puestos tiene la zona: lavadoras, canchas… */
  const puestos = zona.total || cuposPorDefecto;
  const defaultType =
    rol === "huesped-temporal" ? "Huésped Temporal" : "Residente";
  /*
    `duracion_maxima_min` esta en MINUTOS, y esto construia el desplegable con
    `Array.from({length: maxDuration})`: para la piscina, 120 opciones, de "1
    hora" a "120 horas". El formulario de la administracion tenia ademas dos
    campos sobre la misma columna, uno etiquetado "(min)" y otro "(horas)".
  */
  /*
    La zona tiene mas de un puesto **y** quien reserva elige cual
    (`elige_numero`, 29/10/2026). Si no elige, se le asigna uno libre al
    guardar: en la piscina «10» es cuántas reservas caben, no diez piscinas.
  */
  const pideNumero = puestos > 1 && Boolean(zona.eligeNumero);
  const asignaNumeroSolo = puestos > 1 && !zona.eligeNumero;
  const maxDuracionMin = zona.duracionMaximaMin || duracionPorDefecto;
  const maxHoras = horasMaximas(maxDuracionMin);
  /*
    Las franjas que se ofrecen, con el mismo paso que la grilla de la zona
    (`zona_franja_minutos`): si no, pulsar una hora de la grilla abría el
    formulario con la hora en blanco.
  */
  const opcionesHora = useMemo(
    () =>
      franjas(
        zonaConfig?.horarioApertura || null,
        zonaConfig?.horarioCierre || null,
        maxDuracionMin,
        franjaMin,
      ),
    [zonaConfig?.horarioApertura, zonaConfig?.horarioCierre, maxDuracionMin, franjaMin],
  );
  const horaInicial = initialHour
    ? opcionesHora.find((option) =>
        option.startsWith(initialHour.replace(/:00$/, "")),
      ) || ""
    : "";

  const form = useForm<ReservaZonaFormData>({
    // La zona decide si hay numero que elegir: cuatro lavadoras si, una
    // piscina no.
    resolver: zodResolver(construirReservaZonaSchema(pideNumero)),
    defaultValues: {
      hora: horaInicial,
      numero: "",
      fecha: initialDate ? new Date(initialDate) : ahora(),
      // «Solo yo» de salida: es lo que mas se reserva, y dejarlo vacio
      // obligaba a contestar una pregunta que casi siempre tiene la misma
      // respuesta.
      peopleCount: SOLO_YO,
      asistentes: [],
      comments: initialComments ?? "",
      depto: initialDepartment || "506 C",
      acceptTerms: false,
    },
  });

  /*
    Un huesped temporal no puede llevar mas gente de la que cabe en el
    alojamiento: la piscina admite veinte y la 102 se alquila para cinco. Sus
    acompañantes son la gente de su estancia, asi que manda el tope mas
    pequeño de los dos. A un residente no le aplica: `config` es null.
  */
  const { config: alojamiento, unidad: alojadoEn } = useMiAlojamiento();
  const esHuesped = rol === "huesped-temporal";
  const maxHuespedes = esHuesped ? alojamiento?.maxHuespedes : null;
  /*
    Un huésped no apunta gente de fuera (hueco 42, 27/10/2026): elige entre las
    personas de su estancia, que pasaron por el preregistro. La base lo exige.
  */
  const { data: genteDeMiEstancia = [], isSuccess: genteCargada } = useQuery({
    queryKey: ["zonas", "gente-de-mi-estancia", alojadoEn?.uuid],
    queryFn: () => nombresDeMiEstancia(alojadoEn?.uuid ?? ""),
    enabled: esHuesped && Boolean(alojadoEn?.uuid),
  });

  /*
    Quienes viven conmigo, para sumarlos con un toque (18/11/2026, pedido del
    cliente). Solo a quien vive aquí: el huésped elige de su estancia y la
    portería reserva por otra vivienda.
  */
  const miVivienda = useUnidadActiva()?.unidadId ?? "";
  const usuarioId = useAuthStore((s) => s.usuarioId);
  const ofreceMiVivienda = !esHuesped && rol !== "guardia" && rol !== "administrador";
  const { data: personasDeMiVivienda = [] } = useQuery({
    queryKey: ["unidad", "personas", miVivienda],
    queryFn: () => obtenerPersonasDeUnidad(miVivienda),
    enabled: ofreceMiVivienda && Boolean(miVivienda),
  });

  const cantidadPersonas = useMemo(
    () =>
      opcionesDeAsistentes(
        // Las personas por reserva, si la zona las pone (18/11/2026); si no, la capacidad.
        zona.personasPorReserva || (zonaConfig?.capacidadMaxima ?? 0),
        maxHuespedes,
        // Mientras no llega la lista no se recorta: se recortaría a cero.
        esHuesped && genteCargada ? genteDeMiEstancia.length : null,
      ),
    [zona.personasPorReserva, zonaConfig?.capacidadMaxima, maxHuespedes, esHuesped, genteCargada, genteDeMiEstancia.length],
  );

  /*
    Cuánto tiempo se reserva (pedido del cliente, 29/10/2026: «no deja
    seleccionar cuánto tiempo quiero reservar, se selecciona el máximo»). La
    franja de la grilla dura lo máximo de la zona; aquí se elige desde la
    duración mínima de la zona (o el paso de la grilla) hasta esa máxima, de
    paso en paso, sin pasar del cierre. Por defecto, lo mínimo.
  */
  const horaElegida = form.watch("hora");
  const aMinutos = (h: string) => {
    const [hh, mm] = h.split(":").map(Number);
    return (hh || 0) * 60 + (mm || 0);
  };
  const aTexto = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const inicioElegido = String(horaElegida ?? "").split(/\s*-\s*/)[0]?.trim() ?? "";
  const pasoDuracion = franjaMin > 0 ? franjaMin : 30;
  const duracionMinima = Math.max(
    pasoDuracion,
    (zona as typeof zona & { duracionMinimaMin?: number }).duracionMinimaMin || 0,
  );
  const opcionesDuracion = useMemo(() => {
    const cierre = zonaConfig?.horarioCierre ? aMinutos(zonaConfig.horarioCierre) : null;
    const inicio = inicioElegido ? aMinutos(inicioElegido) : null;
    const tope =
      cierre !== null && inicio !== null ? Math.min(maxDuracionMin, cierre - inicio) : maxDuracionMin;
    const opciones: { value: number; label: string }[] = [];
    /*
      «Por bloques» y «Horario libre» por fin hacen cosas distintas
      (18/11/2026, pedido del cliente): con bloques la franja es fija --dura
      lo que dice la zona--; con horario libre se elige cuánto tiempo.
    */
    const desdeDuracion = zona.usaSlots ? tope : duracionMinima;
    for (let d = desdeDuracion; d <= tope; d += pasoDuracion) {
      const h = Math.floor(d / 60);
      const m = d % 60;
      const label = h && m ? `${h} h ${m} min` : h ? `${h} ${h === 1 ? "hora" : "horas"}` : `${m} min`;
      opciones.push({ value: d, label });
    }
    return opciones;
  }, [inicioElegido, maxDuracionMin, duracionMinima, pasoDuracion, zonaConfig?.horarioCierre, zona.usaSlots]);
  const [duracionElegida, setDuracionElegida] = useState<number | null>(null);
  const duracion =
    duracionElegida && opcionesDuracion.some((o) => o.value === duracionElegida)
      ? duracionElegida
      : (opcionesDuracion[0]?.value ?? null);
  /** «07:30 - 08:00»: la hora de inicio y la de fin según el tiempo elegido. */
  const horaConDuracion =
    inicioElegido && duracion ? `${inicioElegido} - ${aTexto(aMinutos(inicioElegido) + duracion)}` : (horaElegida ?? "");

  /*
    El guardia reservando por un vecino una zona de pago (29/10/2026): tiene
    que adjuntar el comprobante. Si la administración le dio el permiso de
    aprobar reservas, queda aprobada con él; si no, queda pendiente y la
    administración lo ve al aprobar.
  */
  const esGuardia = rol === "guardia";
  const costos = zona as typeof zona & { costoReserva?: number; costoLimpieza?: number; montoGarantia?: number };
  const zonaDePago =
    (costos.costoReserva ?? 0) + (costos.costoLimpieza ?? 0) + (costos.montoGarantia ?? 0) > 0;
  // A todos, no solo al guardia (Para Claude 143, 29/10/2026), y solo si el
  // edificio pide comprobantes (Para Claude 202, 01/11/2026).
  const comprobantesEnZonas = useComprobantesEnZonas();
  /*
    09/11/2026 (Correcciones fila 12): el guardia no adjunta comprobantes y
    no reserva zonas de pago --el pago es cosa de la vivienda y de la
    administración--. La base lo rechaza igual (`la_porteria_no_reserva_lo_que_se_paga`).
  */
  const pideComprobante = zonaDePago && comprobantesEnZonas && !esGuardia;
  const guardiaNoPuede = esGuardia && zonaDePago;
  const [comprobante, setComprobante] = useState<ArchivoElegido | null>(null);
  const condominioActivo = useCondominioActivo();
  const condominios = useAuthStore((s) => s.condominios);
  const membresiaDeGuardia =
    condominios.find((c) => c.rol === "guardia" && c.condominioId === condominioActivo) ??
    condominios.find((c) => c.rol === "guardia");
  const guardiaApruebaReservas = Boolean(
    (membresiaDeGuardia?.permisos as Record<string, unknown> | undefined)?.reservas,
  );

  const peopleCount = form.watch("peopleCount");
  const acceptTerms = form.watch("acceptTerms");
  const hora = form.watch("hora");
  const asistentes = form.watch("asistentes");
  const durations = useMemo(
    () =>
      Array.from(
        { length: maxHoras },
        (_, index) => `${index + 1} ${index === 0 ? "hora" : "horas"}`,
      ),
    [maxHoras],
  );
  const fecha = form.watch("fecha");
  const fechaISO = useMemo(() => {
    const dia = fecha instanceof Date ? fecha : ahora();
    return formatDateInput(dia);
  }, [fecha]);

  /*
    Que puestos estan cogidos ese dia. No se puede deducir de las reservas que
    el cliente ve --`reserva_zona_lectura` solo le entrega las suyas--, asi que
    sale de `ocupacion_zona()`, que devuelve lo tomado sin decir de quien es.
  */
  const consultaOcupacion = useQuery({
    queryKey: [...OCUPACION_QUERY_KEY, zona.id, fechaISO],
    queryFn: () => obtenerOcupacion(zona.id, fechaISO, fechaISO),
    enabled: Boolean(zona.id),
  });
  const ocupacion = consultaOcupacion.data;
  /*
    Mientras no llega --o si falla-- la ocupación vale `[]` y todos los puestos
    salían libres: se podía elegir la lavadora que ya tenía otro (13/11/2026).
  */
  const estadoPuestos = estadoDe(consultaOcupacion);
  const puestosSinSaber = Boolean(estadoPuestos.cargando || estadoPuestos.fallo);

  const tramo = useMemo(() => {
    // Con el tiempo elegido, no con la franja máxima (29/10/2026).
    const [desde, hasta] = String(horaConDuracion || hora || "")
      .split(/\s*-\s*/)
      .map((h) => h.trim());
    return desde && hasta ? { desde, hasta } : null;
  }, [hora, horaConDuracion]);

  const numbers = useMemo(() => {
    const todos = Array.from({ length: puestos }, (_, index) =>
      etiquetaDelPuesto(zona.nombre, index + 1, zona.nombresDeZonas),
    );
    // Sin tramo elegido todavia no hay nada que descartar.
    if (!tramo) return [CUALQUIERA, ...todos];
    // Y sin la ocupación no se ofrece ninguno: no se sabe cuáles quedan.
    if (puestosSinSaber) return [];
    const libres = puestosDisponibles({
      nombreZona: zona.nombre,
      puestos,
      ocupados: puestosOcupados(ocupacion ?? [], fechaISO, tramo),
      nombres: zona.nombresDeZonas,
    });
    // «Cualquiera libre» primero (18/11/2026): la base le asigna una.
    return libres.length > 0 ? [CUALQUIERA, ...libres] : [];
  }, [zona, puestos, ocupacion, fechaISO, tramo, puestosSinSaber]);

  /*
    Si el puesto elegido deja de estar libre --porque se cambia la hora o el
    dia-- se suelta la eleccion en vez de mandar a la base algo que va a
    rechazar.
  */
  const numeroElegido = form.watch("numero");
  useEffect(() => {
    if (numeroElegido && !numbers.includes(numeroElegido)) {
      form.setValue("numero", "", { shouldValidate: true });
    }
  }, [numbers, numeroElegido, form]);

  useEffect(() => {
    const count = cuantosAsistentes(peopleCount);
    const current = form.getValues("asistentes");
    form.setValue(
      "asistentes",
      Array.from(
        { length: count },
        (_, index) =>
          current[index] || {
            nombre: "",
            tipoParticipante: defaultType as (typeof participantTypes)[number],
          },
      ),
      { shouldValidate: true },
    );
  }, [peopleCount, defaultType, form]);

  const submit = form.handleSubmit((data) => {
    // La reserva se ata a una unidad real por FK. `depto` era texto libre.
    const unidad = resolverUnidad(undefined, data.depto);
    if (!unidad) {
      addToast(tx("No pudimos identificar el departamento de la reserva"), "error");
      return;
    }

    if (guardiaNoPuede) {
      addToast(tx("Esta zona es de pago: la reserva la hace la vivienda o la administración."), "error");
      return;
    }
    /*
      El comprobante ya no se pide antes de reservar (18/11/2026, pedido del
      cliente): primero se reserva, queda pendiente, y se adjunta después
      dentro del plazo de la zona.
    */
    if (tramo && puestosSinSaber) {
      addToast(tx("Todavía no sabemos qué puestos quedan libres. Espera un momento o reintenta."), "error");
      return;
    }
    if (asignaNumeroSolo && numbers.length === 0) {
      addToast(tx("A esa hora ya no queda sitio en esta zona. Elige otra hora."), "error");
      return;
    }

    // La hora de fin sale del tiempo elegido (29/10/2026), no de la franja.
    const [horaInicio, horaFin] = String(horaConDuracion || data.hora)
      .split(/\s*-\s*/)
      .map((h) => h.trim());

    agregarReserva({
      zonaId: zona.id,
      unidadId: unidad.unidadId,
      fecha: formatDate(data.fecha ?? ahora()),
      horaInicio: horaInicio || "00:00",
      horaFin: horaFin || horaInicio || "00:00",
      // Restaba uno, como si el primer nombre fuera el del titular. La
      // pantalla pide «personas que asistiran **junto al titular**», asi que
      // no lo es: dos nombres quedaban asentados como un acompañante.
      acompanantes: cuentaDeAcompanantes(data.asistentes),
      // El desplegable lo pedia como obligatorio y su valor no se mandaba:
      // dos vecinos podian reservar la misma lavadora a la misma hora.
      // «Cualquiera libre» va sin número: la base asigna uno libre (18/11/2026).
      numeroRecurso:
        data.numero === CUALQUIERA
          ? null
          : numeroDelPuesto(asignaNumeroSolo ? (numbers.find((n) => n !== CUALQUIERA) ?? "") : data.numero),
      // Se escribia y se tiraba: el formulario lo pedia y el payload no lo
      // llevaba, asi que «Comentarios u observaciones» no llegaba a ninguna
      // parte.
      comentarios: data.comments,
      // El formulario no deja reservar sin aceptarlo; la base guarda el texto.
      aceptaReglamento: Boolean(data.acceptTerms),
      participantes: data.asistentes
        .filter((person) => person.nombre)
        .map((person) => ({
          nombre: person.nombre,
          tipo: person.tipoParticipante,
        })),
    }, {
      /*
        El numero se ensena **cuando vuelve de la base**, no antes. Sorteandolo
        aqui, la pantalla ensenaba uno y la fila guardaba el mismo por pura
        inercia --el repositorio lo reenviaba-- de modo que la secuencia de la
        base no se usaba nunca.
      */
      onSuccess: async (creada) => {
        let pendiente = creada.estado === "pendiente";
        if (comprobante) {
          try {
            setTerminando("comprobante");
            await enviarComprobante(creada.id, comprobante);
            if (esGuardia && guardiaApruebaReservas && pendiente) {
              setTerminando("aprobando");
              await resolverReserva(creada.id, "Aprobado");
              pendiente = false;
            }
          } catch (e) {
            addToast(
              tx`La reserva se creó, pero ${
                (e as { message?: string } | null)?.message ?? tx("no se pudo adjuntar el comprobante")
              }. Adjúntalo desde Reservas.`,
              "error",
            );
          } finally {
            setTerminando(null);
          }
        }
        onSuccess?.({
          depto: data.depto,
          hora: horaConDuracion || data.hora,
          reservaNum: creada.numero,
          // El que toco, no el que se pidio: si la reserva llega sin numero
          // lo asigna la base.
          puesto: creada.numeroRecurso,
          puestoNombre:
            puestos > 1 && creada.numeroRecurso
              ? etiquetaDelPuesto(zona.nombre, creada.numeroRecurso, zona.nombresDeZonas)
              : "",
          zona: zona.nombre,
          pendiente,
          fecha: formatDate(data.fecha ?? ahora()),
          personas: 1 + cuentaDeAcompanantes(data.asistentes),
          faltaComprobante: pideComprobante && !comprobante,
          plazoAdjuntoMinutos: zona.plazoAdjuntoMinutos ?? 0,
        });
      },
    });
  });

  return {
    form,
    control: form.control,
    errors: form.formState.errors,
    submit,
    /** La reserva va camino de la base: el botón espera y lo dice. */
    creandoReserva: creandoReserva || terminando !== null,
    /** Qué está haciendo mientras espera, para decirlo en el botón. */
    queHace:
      terminando === "comprobante"
        ? tx("Subiendo el comprobante…")
        : terminando === "aprobando"
          ? tx("Aprobando la reserva…")
          : creandoReserva
            ? tx("Guardando la reserva…")
            : null,
    zonaConfig,
    maxDuracionMin,
    maxHoras,
    opcionesHora,
    durations,
    /** La zona tiene mas de un puesto que elegir. */
    pideNumero,
    /*
      Lo que impide guardar, dicho. El boton se apagaba con
      `!hora || !acceptTerms` y no decia por que --y el numero ni siquiera
      entraba en esa cuenta, asi que se podia reservar sin elegir lavadora--.
    */
    falta: frasede(
      loQueFalta({
        hora: hora ?? "",
        pideNumero,
        numero: numeroElegido ?? "",
        // A quien vive aquí el reglamento se le abre al pulsar «Reservar»
        // (18/11/2026); la portería sigue marcando la casilla por el vecino.
        aceptaReglamento: esGuardia ? Boolean(acceptTerms) : true,
      }),
    ),
    numbers,
    /** La ocupación del día: hasta que llega, el desplegable de puestos espera. */
    estadoPuestos,
    /** Cuánto tiempo se puede reservar desde la hora elegida, y el elegido. */
    /** El guardia en una zona de pago: comprobante obligatorio. */
    pideComprobante,
    guardiaNoPuede,
    esGuardia,
    comprobante,
    elegirComprobante: setComprobante,
    opcionesDuracion,
    duracion,
    elegirDuracion: setDuracionElegida,
    horaConDuracion,
    // La lista iba de 1 a 10 personas para cualquier zona; ahora la limita la
    // capacidad de esa zona.
    cantidadPersonas,
    participantTypes,
    hora,
    acceptTerms,
    asistentes,
    /** Solo para un huésped: los nombres que puede elegir. `null` si escribe libre. */
    genteDeMiEstancia: esHuesped ? genteDeMiEstancia : null,
    /** Horas para adjuntar el comprobante (18/11/2026). 0 = sin plazo. */
    plazoAdjuntoMinutos: zona.plazoAdjuntoMinutos ?? 0,
    /** Los nombres de quienes viven conmigo, para sumarlos (18/11/2026). */
    nombresDeMiVivienda: ofreceMiVivienda ? nombresParaSumar(personasDeMiVivienda, usuarioId) : [],
    /** Suma a esa persona: sube la cuenta si hace falta y la pone en el primer hueco. */
    sumarAsistente: (nombre: string) => {
      const actuales = form.getValues("asistentes");
      if (actuales.some((a) => a.nombre === nombre)) return;
      const hueco = actuales.findIndex((a) => !a.nombre.trim());
      if (hueco >= 0) {
        form.setValue(`asistentes.${hueco}.nombre`, nombre, { shouldValidate: true });
        return;
      }
      const siguiente = cantidadPersonas[actuales.length + 1];
      if (!siguiente) return;
      form.setValue("peopleCount", siguiente);
      // El efecto de arriba agrega la fila; el nombre entra en el siguiente tick.
      setTimeout(() => form.setValue(`asistentes.${actuales.length}.nombre`, nombre, { shouldValidate: true }), 0);
    },
  };
}
