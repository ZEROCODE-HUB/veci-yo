import { tx } from "@/shared/idioma";
import { obtenerLimitesRentaCorta } from "@/features/administrador/services/condominio.repo";
import { useRentaCortaPermitida } from "@/features/propietario/hooks/useRentaCortaPermitida";
import { useQueryClient } from "@tanstack/react-query";
import { VISITAS_QUERY_KEY } from "./useVisitas";
import { useErroresDeCampo } from "./useErroresDeCampo";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { estadoDe } from "@/shared/components";
import { obtenerVerificacionDeDocumento } from "@/features/administrador/services/condominio.repo";
import {
  adjuntarFotosVisita,
  diasOcupados,
  eliminarVisita,
  fechaParaBase,
  huespedAlojadoHasta,
  visitasDeAmigosEn,
  type VisitaDeAmigos,
} from "../services/visitas.repo";
import { mensajeDeError } from "@/shared/utils/error.util";
import { obtenerSuscripcion } from "@/features/propietario/services/suscripcion.repo";
import { suscripcionVigente } from "@/features/propietario/services/suscripcionVigente";
import { useDocumentosDelEdificio } from "@/shared/hooks";
import { useLista } from "@/shared/hooks/useLista";
import type { Database } from "@/shared/types/database.types";
import { opcionesDeDocumento, type ReglaDeDocumento } from "@/shared/services/documentos.repo";
import {
  useAuthStore,
  useUbicacionStore,
  useUIStore,
} from "@/stores";
import {
  useUnidadesDisponibles,
  useNavegacion,
  useParametros,
  useParametrosDeLaBase,
  useCondominioActivo,
  useUnidadActiva,
} from "@/shared/hooks";
import { ahora, formatDate, formatDateInput, formatDateIso, formatTime } from "@/shared/utils";
import type { PlataformaReserva, VisitaItem } from "@/shared/types";
import { tipoHaciaBase } from "../services/visitas.repo";
import {
  errorDeCorreo,
  errorDeDocumento,
  errorDeTelefono,
  errorDeVehiculos,
  yaPaso,
} from "../helpers/validarVisita";
import { tiposQuePuedeRegistrar } from "../helpers/tiposQuePuedeRegistrar";
import { useVisitas } from "./useVisitas";
import { useVisitaNuevo } from "./useVisitaNuevo";
import { useEstacionamientosVisita } from "./useEstacionamientosVisita";
import { entraAlRegistrar } from "../helpers/entraAlRegistrar";
import { useOficios } from "./useOficios";
import { useDocumentoDeAmigos } from "./useDocumentoDeAmigos";
import { agregarTrabajador, invitarTrabajador } from "@/features/propietario/services/trabajadores.repo";
import { paisPorDefecto } from "@/shared/constants";

/**
 * Estado y reglas del alta de visitas.
 *
 * La pantalla tenia 1271 lineas: treinta `useState`, siete `useEffect` y un
 * `handleGuardar` de 170, todo mezclado con el JSX. Aqui queda la logica y
 * alli solo la composicion, como pide la regla 12.
 *
 * Los datos personales del visitante venian precargados con los de una persona
 * inventada ("Mariano Lazarto", con cedula, correo y telefono): quien
 * registraba una visita partia de esos valores y, si no los borraba, quedaban
 * guardados como los del invitado real.
 */
export function useVisitasNuevo() {
  const navigation = useNavegacion();
  const parametros = useParametros("VisitasNuevo");
  const { crearVisita, creando } = useVisitas();
  const {
    resolver: resolverUnidad,
    torres: torresReales,
    codigosDe,
    cargando: cargandoUnidades,
  } = useUnidadesDisponibles({ deMiGarita: true });
  /*
    La vivienda de quien registra, **desde la sesion**.

    `resolverUnidad` busca en todas las del edificio por el texto de los dos
    desplegables, y para un residente eso era un rodeo con dos agujeros: la
    lista llega por red --mientras no ha llegado esta vacia, `find` devuelve
    `undefined` y la pantalla acusaba de no elegir torre y departamento a quien
    no tiene esos dos desplegables-- y la comparacion es letra por letra, asi
    que una vivienda sin torre daba «Torre » contra «Torre 0» y tampoco casaba.

    Es la regla 8 otra vez: las viviendas de las que alguien **es miembro**
    vienen en la sesion, y ya estan aqui cuando se pinta la pantalla.
  */
  const unidadDeLaSesion = useUnidadActiva();

  /*
    Si esta vivienda tiene la renta corta al dia.

    El cartel «Huesped Temporal — Requiere suscripcion» estaba **escrito a
    fuego**: salia siempre que el tipo fuera una estancia, con suscripcion y
    sin ella. O sea que un anfitrion que paga abria la pantalla y leia que
    tiene que activar algo que ya tiene, con un camino a Configuracion que no
    le hace ninguna falta.

    Es la familia de «una prop escrita a fuego es una casilla decorativa con
    otra forma», y la respuesta ya existia dos pantallas mas alla:
    `VisitasHistorialScreen` pinta el mismo cartel detras de `huespedDisponible`,
    que si pregunta. Aqui se pregunta lo mismo.
  */
  const {
    data: suscripcion,
    isLoading: cargandoSuscripcion,
  } = useQuery({
    queryKey: ["suscripcion", unidadDeLaSesion?.unidadId ?? ""],
    queryFn: () => obtenerSuscripcion(unidadDeLaSesion?.unidadId ?? ""),
    enabled: Boolean(unidadDeLaSesion?.unidadId),
  });
  const tieneSuscripcion = suscripcionVigente(suscripcion ?? null);

  const { validar } = useVisitaNuevo();
  const { addToast } = useUIStore();
  const queryClient = useQueryClient();
  const rolActivo = useAuthStore((s) => s.rolActivo);
  const ubicaciones = useUbicacionStore((s) => s.ubicaciones);
  const ubicacionActiva = ubicaciones.find((u) => u.favorito) || ubicaciones[0];
  const { cupos: cuposDeVisita, asignar: asignarCupo } =
    useEstacionamientosVisita({ deMiGarita: true });

  const esGuardia = rolActivo === "guardia";
  const esAdmin = rolActivo === "administrador";
  const esHuesped = rolActivo === "huesped-temporal";
  const esGuardiaOAdmin = esGuardia || esAdmin;

  const rentaCortaPermitida = useRentaCortaPermitida(unidadDeLaSesion?.unidadId);
  // La portería, solo amigos o familia y profesionales temporales (16/11/2026).
  const tiposDisponibles = tiposQuePuedeRegistrar({
    esGuardia,
    esAdmin,
    esHuesped,
    esTrabajador: rolActivo === "trabajador",
    rentaCortaPermitida: Boolean(rentaCortaPermitida),
  });

  const tipoPreseleccionado = parametros?.tipoPreseleccionado;
  /*
    Las visitas de amigos ya anunciadas que caen en la reserva que se va a
    crear (10/11/2026): se enseñan antes de guardar, para cancelarlas o seguir.
  */
  const [amigosEnLaEstancia, setAmigosEnLaEstancia] = useState<VisitaDeAmigos[] | null>(null);
  const guardarAunqueHayaAmigos = useRef(false);
  const [tipoSeleccionado, setTipoSeleccionado] = useState<string | null>(
    tipoPreseleccionado && tiposDisponibles.includes(tipoPreseleccionado)
      ? tipoPreseleccionado
      : null,
  );

  /** Se mira en varios sitios; el de dentro de `handleGuardar` es el mismo. */
  const esHuespedTemporalElegido = tipoSeleccionado === "huesped-temporal";
  /*
    Los dias que esta vivienda ya tiene reservados, para tacharlos en el
    calendario. La base rechaza una estancia solapada desde el 09/10/2026, y
    sin esto el anfitrion elige unas fechas y se entera al guardar.
  */
  const consultaDeOcupados = useQuery({
    queryKey: ["dias-ocupados", unidadDeLaSesion?.unidadId ?? ""],
    queryFn: () => diasOcupados(unidadDeLaSesion?.unidadId ?? ""),
    // También para «Amigos o familia» (10/11/2026): ahí se tachan las noches
    // del huésped. Solo se pedían para una reserva, así que el calendario de
    // amigos salía limpio hasta pasar antes por «Huésped temporal».
    enabled:
      Boolean(unidadDeLaSesion?.unidadId) &&
      (esHuespedTemporalElegido || tipoSeleccionado === "amigos"),
  });
  const ocupados = consultaDeOcupados.data;

  const [torre, setTorre] = useState("");
  const [depto, setDepto] = useState("");
  // Una visita de una persona es el caso normal; "5" venia del mock.
  const [personas, setPersonas] = useState("1");
  const [cantidadMenores, setCantidadMenores] = useState(0);
  /*
    En una estancia, cuántos vienen es **opcional** (15/10/2026): si el
    anfitrión no lo sabe, lo dice el huésped en su preregistro —personas,
    menores y vehículos— y el único tope es el aforo del alojamiento. Desde
    el 14/12/2026 viene marcado «Sé cuántas personas vienen», lo más común.
  */
  const [fijarCuantos, setFijarCuantos] = useState(true);
  // De dónde viene una estancia creada a mano (16/10/2026).
  const [plataforma, setPlataforma] = useState<PlataformaReserva>("directo");
  const [selectedDate, setSelectedDate] = useState(ahora());

  /**
   * El día en que el huésped se va.
   *
   * Antes no existía: el formulario tenía un solo calendario y esto escribía
   * `fechaDesde` y `fechaHasta` con el mismo valor, así que **toda estancia
   * medía cero noches**. Un huésped del 1 al 5 de octubre quedaba registrado
   * entrando y saliendo el día 1, y como `cerrar_precheckin` construye su
   * membresía con esas fechas --y la caduca en `fecha_hasta + 1`-- al día
   * siguiente perdía la aplicación, el libro y la clave de la puerta.
   *
   * Solo lo pide la renta corta. Un amigo o un profesional vienen y se van el
   * mismo día, y para ellos las dos fechas siguen coincidiendo. Punto 67 de
   * `REVISAR-A-OJO.md`.
   */
  const [fechaSalida, setFechaSalida] = useState("");
  /**
   * Si quien reserva ya eligió la llegada de la estancia (24/10/2026). El
   * calendario arrancaba con hoy puesto como llegada, y el cliente no sabía
   * si estaba elegido o no («automáticamente se selecciona la fecha de hoy o
   * no sé, es confuso»). Ahora nace sin nada marcado.
   */
  const [llegadaElegida, setLlegadaElegida] = useState(false);

  /*
    Si la porteria compara el documento del invitado lo decide **el edificio**,
    no el tipo de visita. Antes esto era `tipo === "amigos" ? "no_verificar" :
    "verificar"`, escrito a fuego, mientras la pantalla le pedia el documento a
    quien invitaba y le decia que su invitado lo presentara en porteria: una
    comprobacion prometida que nadie hacia. Punto 66 de `REVISAR-A-OJO.md`.
  */
  const condominioId = useCondominioActivo() ?? "";
  // Los documentos que se piden en el país del edificio.
  const documentos = useDocumentosDelEdificio(condominioId);
  const {
    data: verificarDocumento = true,
    isLoading: cargandoVerificarDocumento,
  } = useQuery({
    queryKey: ["condominio", "verificar-documento", condominioId],
    queryFn: () => obtenerVerificacionDeDocumento(condominioId),
    enabled: Boolean(condominioId),
  });
  /*
    Amigos y familiares: el documento es opcional y por defecto no se
    verifica; solo si quien invita lo pide (30/10/2026). Los profesionales
    siguen la regla del edificio, que viene encendida.
  */
  const [amigoVerifica, setAmigoVerifica] = useState(false);
  /*
    Cuando la portería registra a un amigo o familiar, si le pide documento lo
    decide el edificio (`documento_amigos_obligatorio`, 16/11/2026), no una
    casilla: el guardia tiene a la persona delante.
  */
  const documentoDeAmigos = useDocumentoDeAmigos();
  const [nombre, setNombre] = useState("");
  // Sin preseleccion: "Cédula" era ambiguo entre ciudadania y extranjeria.
  const [tipoId, setTipoId] = useState("");
  const [identificacion, setIdentificacion] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  /*
    El profesional permanente, en un solo registro (18/11/2026, pedido del
    cliente): «¿Tendrá cuenta en la app?». Con cuenta se le manda el acceso
    al correo de arriba y se eligen sus permisos; sin cuenta sale en el
    directorio de la vivienda. Antes era otro formulario, en Invitar.
  */
  const [conCuenta, setConCuenta] = useState(false);
  const [puedeContestarCitofono, setPuedeContestarCitofono] = useState(true);
  const [puedeCrearVisitas, setPuedeCrearVisitas] = useState(false);
  const [horaInicio, setHoraInicio] = useState(() => {
    if (!esGuardia) return "";
    const now = ahora();
    return formatTime(now);
  });
  /*
    Los días en que viene un profesional permanente. De entrada, los del
    parámetro `profesional_dias_por_defecto` del edificio (hoy de lunes a
    viernes); quien registra los cambia. `null` es «nadie los ha tocado».
  */
  const parametrosDeLaBase = useParametrosDeLaBase();
  const [diasElegidos, setDiasTrabajo] = useState<number[] | null>(null);
  const diasTrabajo =
    diasElegidos ??
    (parametrosDeLaBase.listo
      ? parametrosDeLaBase.lista<number>("profesional_dias_por_defecto")
      : []);
  const [profesion, setProfesion] = useState("");
  const [profesionOtro, setProfesionOtro] = useState("");
  const { oficios, esOtro } = useOficios(tipoSeleccionado);
  const pideOtraProfesion = esOtro(profesion);
  const [tieneVehiculo, setTieneVehiculo] = useState(false);
  const [cantidadVehiculos, setCantidadVehiculos] = useState(1);
  /** El huésped trae mascota (QA 23/10/2026): su preregistro la pide. */
  const [traeMascota, setTraeMascota] = useState(false);
  /*
    El tipo de cada vehiculo se guarda como **codigo** del enum: el nombre lo
    pone el selector con la lista `tipos_de_vehiculo`, que el administrador
    renombra y ordena. Antes viajaba el nombre y se traducia al guardar, y un
    nombre cambiado dejaba el vehiculo sin tipo (28/10/2026).
  */
  const tiposDeVehiculo = useLista("tipos_de_vehiculo");
  const primerTipoDeVehiculo = tiposDeVehiculo.opciones[0]?.codigo ?? "";
  const [vehiculos, setVehiculos] = useState<{ placa: string; tipo: string; marca?: string; color?: string }[]>(
    [],
  );
  const [acompanantes, setAcompanantes] = useState<
    {
      nombre: string;
      ci: string;
      esMenor: boolean;
      /**
       * Con quién viene, si es menor (hueco 36): -1 el titular, o la posición
       * del acompañante adulto en esta lista.
       */
      conQuien?: number;
      /** Qué es del menor ese adulto: la base lo pide con él. */
      parentesco?: "padre" | "madre" | "tutor_legal" | "otro";
    }[]
  >([]);
  const [aviso, setAviso] = useState<
    "solo_notificar" | "notificar_y_anunciar"
  >("notificar_y_anunciar");
  const [aprobadoPor, setAprobadoPor] = useState("");
  const [anotacionesGuardia, setAnotacionesGuardia] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  /** La estancia recién creada: su enlace va en el mensaje para el huésped. */
  const [visitaCreadaId, setVisitaCreadaId] = useState<string | null>(null);
  const [esParaAdministracion, setEsParaAdministracion] = useState(false);
  const [showAvisoMenores, setShowAvisoMenores] = useState(false);
  const [fotosIngreso, setFotosIngreso] = useState<string[]>([]);
  const [estacionamientosSel, setEstacionamientosSel] = useState<string[]>([]);
  const { errores, marcarError, limpiarErrores } = useErroresDeCampo({
    nombre,
    documento: identificacion,
    correo: email,
    telefono,
    profesion: `${profesion}|${profesionOtro}`,
    horaInicio,
    aprobadoPor,
    depto,
  });
  /** El aviso de arriba y, además, el error debajo del campo que falta. */
  const fallar = (campo: keyof typeof errores, mensaje: string) => {
    marcarError(campo, mensaje);
    addToast(mensaje, "error");
  };
  /*
    Un profesional temporal puede venir sin torre ni departamento (Para Claude
    150, 29/10/2026): es trabajo del edificio, como una visita a la
    administración.
  */
  const torreYDeptoOpcionales = esGuardiaOAdmin && tipoSeleccionado === "temporal";

  const esProfesional =
    tipoSeleccionado === "temporal" || tipoSeleccionado === "permanente";
  // Amigos y familiares: lo decide quien invita; el resto, el edificio.
  const esAmigos = tipoSeleccionado === "amigos";
  /*
    En la portería el amigo no se «verifica» después: el guardia escribe el
    documento que tiene en la mano y la visita nace dentro (16/11/2026).
  */
  const verificaEsta = esAmigos ? !esGuardia && amigoVerifica : verificarDocumento;
  /** La portería pide documento a amigos y familiares (regla del edificio). */
  const porteriaPideDocumento = esGuardia && esAmigos && documentoDeAmigos.obligatorio;
  // El número se pide si se va a verificar, y siempre a un profesional.
  const pideDocumento = !esAmigos || (esGuardia ? porteriaPideDocumento : amigoVerifica);

  /*
    La salida se guarda como `yyyy-MM-dd` --asi se compara y asi viaja-- y el
    calendario trabaja con `Date`. Se parte la cadena en vez de construir un
    `Date` con ella: `new Date("2026-10-12")` se lee como UTC y al oeste de
    Greenwich pinta el dia anterior, que es el defecto que ya documenta
    `formatDateIso`.
  */
  const salidaComoFecha = (() => {
    if (!fechaSalida) return null;
    const [anio, mes, dia] = fechaSalida.split("-").map(Number);
    return anio && mes && dia ? new Date(anio, mes - 1, dia) : null;
  })();

  /*
    `personas` se guarda como texto porque nacio de un campo de texto. Lo que
    la pantalla necesita es el numero, y lo necesita en tres sitios --el
    contador, su tope y el de menores--, asi que se convierte una sola vez.
  */
  const cuantasPersonas = Math.max(1, parseInt(personas) || 1);

  /*
    Los límites que pone el edificio a la renta corta (personas máximas, noches
    mínimas), como **aviso**: el KT (flujo 4.1) decide que no bloquean. Hasta
    el 29/10/2026 solo se veían en la configuración del alojamiento, así que al
    registrar una reserva que los pasaba no se decía nada (Para Claude 163).
  */
  const { data: limitesDelEdificio, isLoading: cargandoLimites } = useQuery({
    queryKey: ["condominio", "limites-renta-corta", condominioId],
    queryFn: () => obtenerLimitesRentaCorta(condominioId),
    enabled: esHuespedTemporalElegido && Boolean(condominioId),
  });
  const nochesElegidas =
    salidaComoFecha && selectedDate
      ? Math.round(
          (salidaComoFecha.getTime() -
            new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate()).getTime()) /
            86_400_000,
        )
      : null;
  const avisosDelEdificio: string[] = !esHuespedTemporalElegido
    ? []
    : [
        limitesDelEdificio?.capacidadMaxima && fijarCuantos && cuantasPersonas > limitesDelEdificio.capacidadMaxima
          ? tx`El edificio permite hasta ${limitesDelEdificio.capacidadMaxima} personas en renta corta y la reserva lleva ${cuantasPersonas}.`
          : null,
        limitesDelEdificio?.estanciaMinimaNoches && nochesElegidas !== null && nochesElegidas < limitesDelEdificio.estanciaMinimaNoches
          ? tx`El edificio pide al menos ${limitesDelEdificio.estanciaMinimaNoches} noches en renta corta y la reserva tiene ${nochesElegidas}.`
          : null,
      ].filter((t): t is string => Boolean(t));

  /** Los dos extremos del rango, desde el unico calendario de la estancia. */
  const alElegirRango = (desde: Date, hasta: Date | null) => {
    setSelectedDate(desde);
    setLlegadaElegida(true);
    setFechaSalida(hasta ? formatDateInput(hasta) : "");
  };

  /** «Cambiar las fechas»: vuelve a empezar, sin nada marcado. */
  const borrarFechas = () => {
    setLlegadaElegida(false);
    setFechaSalida("");
  };

  /** Las noches que acepta el anfitrión (su configuración de renta corta). */
  const nochesMinimas = suscripcion?.estanciaMinimaNoches ?? 1;
  const nochesMaximas = suscripcion?.estanciaMaximaNoches ?? null;
  // Para avisar si el huésped trae más vehículos (hueco 17).
  const estacionamientosHuesped = suscripcion?.estacionamientosHuesped ?? null;
  // Cuántas personas caben en el alojamiento (hueco 28); nulo = sin fijar.
  const aforoDelAlojamiento = suscripcion?.maxHuespedes ?? null;

  useEffect(() => {
    if (!esGuardiaOAdmin && ubicacionActiva) {
      setTorre(`Torre ${ubicacionActiva.torreNumero || ""}`);
      setDepto(ubicacionActiva.codigo || "");
    }
  }, [esGuardiaOAdmin, ubicacionActiva]);

  useEffect(() => {
    if (esGuardia) setAviso("notificar_y_anunciar");
  }, [esGuardia]);

  useEffect(() => {
    if (esHuespedTemporalElegido && !fijarCuantos) {
      setPersonas("1");
      setCantidadMenores(0);
    }
  }, [esHuespedTemporalElegido, fijarCuantos]);

  useEffect(() => {
    if (tipoSeleccionado === "permanente") {
      setPersonas("1");
      setCantidadMenores(0);
      // Sin calendario (18/11/2026): empieza hoy.
      setSelectedDate(ahora());
    }
  }, [tipoSeleccionado]);

  useEffect(() => {
    const target = tieneVehiculo ? cantidadVehiculos : 0;
    setVehiculos((prev) => {
      const updated = [...prev];
      while (updated.length < target) updated.push({ placa: "", tipo: primerTipoDeVehiculo });
      while (updated.length > target) updated.pop();
      return updated;
    });
  }, [cantidadVehiculos, tieneVehiculo, primerTipoDeVehiculo]);

  useEffect(() => {
    const num = parseInt(personas) || 1;
    const compCount = Math.max(0, num - 1);
    setAcompanantes((prev) => {
      const updated = [...prev];
      while (updated.length < compCount)
        updated.push({ nombre: "", ci: "", esMenor: false });
      while (updated.length > compCount) updated.pop();
      return updated;
    });
  }, [personas]);

  useEffect(() => {
    /*
      Quien es menor lo decide **el contador de arriba**, y nada mas.

      Hasta el 09/10/2026 cada acompañante llevaba ademas su propio interruptor
      «Menor de edad», que decia lo contrario que el contador en cuanto se
      tocaba: se pedian dos personas y un menor, y abajo salia una ficha
      preguntando otra vez lo mismo. El cliente lo dijo asi: «si selecciono 2
      personas y 1 es menor de edad, directo dime que rellene el nombre del
      adulto y abajo del menor». Dos sitios para un dato es un sitio de mas.

      **Los menores van al final**, que es el orden en que se leen las fichas:
      primero los adultos, luego los menores. Antes se marcaban los primeros,
      asi que con tres personas y un menor la ficha del menor salia arriba.

      El tope se calcula **dentro** del updater, con `prev`. Se calculaba con
      `acompanantes` de fuera, que es el valor del render en que se creo el
      efecto: al cambiar el numero de personas --que lo hace el efecto de
      arriba, en la misma tanda-- se marcaba segun una lista que ya no era la
      que habia. Por eso mismo depende tambien de cuantas personas hay: al
      añadir una, la fila nueva nace al final y el reparto cambia.
    */
    setAcompanantes((prev) => {
      const n = Math.max(0, Math.min(cantidadMenores, prev.length));
      return prev.map((a, i) => ({ ...a, esMenor: i >= prev.length - n }));
    });
  }, [cantidadMenores, cuantasPersonas]);

  /*
    El aviso legal de menores lo disparaba el interruptor de cada acompañante.
    Al quitarlo, esa ventana se quedaba **sin nadie que la abriera** --que es
    el defecto de `AdministradorZonasScreen` y el de «Agregar Residente», los
    dos ya documentados-- asi que lo dispara quien ahora toma la decision: el
    contador, la primera vez que pasa de cero.

    Solo en el salto de 0 a 1: subir de uno a dos menores no es una decision
    nueva, y una ventana modal que vuelve a salir en cada pulsacion del «+»
    se convierte en algo que se cierra sin leer.
  */
  const habiaMenores = useRef(false);
  useEffect(() => {
    if (cantidadMenores > 0 && !habiaMenores.current) setShowAvisoMenores(true);
    habiaMenores.current = cantidadMenores > 0;
  }, [cantidadMenores]);

  /*
    Un segundo clic mientras se crea no crea otra visita (Para Claude,
    21/10/2026: «se pueden hacer varios clics y crear varias»). `creando` llega
    un render tarde --dos clics seguidos caben antes--, así que además hay un
    cerrojo que se suelta cuando la creación termina.
  */
  const enviando = useRef(false);
  useEffect(() => {
    if (!creando) enviando.current = false;
  }, [creando]);

  const handleGuardar = async () => {
    if (creando || enviando.current) return;
    limpiarErrores();
    if (!tipoSeleccionado) {
      addToast(tx("Selecciona un tipo de visita"), "error");
      return;
    }
    const esHuespedTemporal = tipoSeleccionado === "huesped-temporal";
    /*
      El nombre es obligatorio salvo para una estancia de huesped.

      Decision del cliente del 02/10/2026: al reservar, el anfitrion solo pone
      **cuantas personas, si hay niños y vehiculos**; el resto lo rellena el
      huesped en su preregistro, que es quien lo sabe. Muchas reservas entran
      ademas por el calendario de Airbnb, que no manda el nombre.

      Lo que no cambia es que la estancia nazca con su titular: `crearVisita` lo
      exige, y el dia que falto, el preregistro entero fallo con un 409.
    */
    if (!esHuespedTemporal && !nombre.trim()) {
      fallar("nombre", tx("El nombre es obligatorio"));
      return;
    }
    /*
      El número de documento: obligatorio en los profesionales, y en amigos y
      familiares solo si quien invita pide que se verifique (30/10/2026, lo
      definido con el cliente; reemplaza a D-69). Con él la portería comprueba
      en la puerta que es quien dice ser. El huésped sigue con su preregistro.
    */
    if (!esHuespedTemporal && pideDocumento && !identificacion.trim()) {
      fallar("documento", tx("El número de documento es obligatorio"));
      return;
    }
    /*
      Lo que sigue salió de recorrer las visitas corrientes el 12/10/2026: la
      pantalla aceptaba todo esto y decía «Visita creada».
    */
    const profesionEscrita =
      pideOtraProfesion
        ? profesionOtro.trim()
        : profesion;
    if (esProfesional && !profesionEscrita) {
      fallar("profesion", tx("Indica la profesión"));
      return;
    }
    const errorDelDocumento = errorDeDocumento(identificacion, documentos.reglaDe(tipoId));
    if (errorDelDocumento) {
      fallar("documento", errorDelDocumento);
      return;
    }
    const errorDelCorreo = errorDeCorreo(email);
    const errorDelTelefono = errorDeTelefono(telefono, {
      minimo: parametrosDeLaBase.numero("telefono_largo_minimo"),
      maximo: parametrosDeLaBase.numero("telefono_largo_maximo"),
    });
    if (errorDelCorreo) {
      fallar("correo", errorDelCorreo);
      return;
    }
    if (errorDelTelefono) {
      fallar("telefono", errorDelTelefono);
      return;
    }
    const errorDeDatos =
      acompanantes.map((a) => errorDeDocumento(a.ci)).find(Boolean) ||
      (tieneVehiculo
        ? errorDeVehiculos(vehiculos.map((v) => v.placa), {
            minimo: parametrosDeLaBase.numero("placa_largo_minimo"),
            maximo: parametrosDeLaBase.numero("placa_largo_maximo"),
          })
        : "");
    if (errorDeDatos) {
      addToast(errorDeDatos, "error");
      return;
    }
    /*
      La portería y la administración eligen la vivienda. Sin elegirla,
      `resolverUnidad("", "")` devolvía **la primera del edificio**: la visita
      quedaba anotada a la 101 y el aviso le llegaba a quien no esperaba a
      nadie.
    */
    const sinVivienda = esParaAdministracion || (torreYDeptoOpcionales && !depto);
    if (esGuardiaOAdmin && !sinVivienda && !depto) {
      fallar("depto", tx("Elige la torre y el departamento de la visita"));
      return;
    }
    /*
      Con vehículo y cupos libres, la portería elige dónde aparca (Para Claude
      148, 29/10/2026): era opcional y se quedaban sin anotar.
    */
    if (
      esGuardia &&
      tieneVehiculo &&
      cuposDeVisita.some((c) => !c.ocupado) &&
      estacionamientosSel.length === 0
    ) {
      addToast(tx("Elige el estacionamiento de la visita"), "error");
      return;
    }
    /*
      Un vecino anuncia a quien va a venir. La portería sí anota lo que ya
      pasó, y su formulario fija el día de hoy.
    */
    if (
      !esGuardiaOAdmin &&
      yaPaso(formatDateInput(selectedDate), formatDateInput(ahora()))
    ) {
      addToast(tx("Ese día ya pasó. Elige hoy o un día posterior."), "error");
      return;
    }
    if (
      tipoSeleccionado === "temporal" &&
      acompanantes.some((a) => !a.ci.trim())
    ) {
      addToast(
        tx("La identificación es obligatoria para todos los acompañantes"),
        "error",
      );
      return;
    }
    // Con la regla del edificio encendida, también los adultos que lo acompañan.
    if (
      porteriaPideDocumento &&
      acompanantes.some((a) => !a.esMenor && a.nombre.trim() && !a.ci.trim())
    ) {
      addToast(tx("En este edificio la portería pide el documento a cada adulto"), "error");
      return;
    }
    if (esGuardia && !horaInicio) {
      fallar("horaInicio", tx("La hora de ingreso es obligatoria"));
      return;
    }
    if (esGuardia && !aprobadoPor.trim()) {
      fallar("aprobadoPor", tx("Indica quién aprobó el ingreso"));
      return;
    }
    if (esGuardia && tipoSeleccionado === "temporal" && !telefono.trim()) {
      fallar("telefono", tx("El teléfono es obligatorio para profesional temporal"));
      return;
    }
    const fechaStr = formatDate(selectedDate);

    /*
      La estancia de un huésped tiene dos extremos. Para los demás tipos la
      salida es el mismo día, que es lo que ya pasaba con todos.
    */
    const esEstancia = esHuespedTemporal;
    if (esEstancia && !llegadaElegida) {
      addToast(tx("Elige en el calendario el día en que llega el huésped"), "error");
      return;
    }
    if (esEstancia && !fechaSalida) {
      addToast(tx("Indica el día en que el huésped se va"), "error");
      return;
    }
    /*
      Al menos una noche. Se comparan en ISO, que ordena como texto sin pasar
      por `Date`.

      Antes solo se rechazaba la salida **anterior** a la llegada, asi que
      entrar y salir el mismo dia pasaba. Y eso no es una estancia: alojarse
      es dormir ahi, y el modelo entero lo da por hecho --la membresia del
      huesped caduca en `fecha_hasta + 1`, las credenciales se abren el dia de
      llegada--.

      Peor todavia en la base: `daterange(17, 17, '[)')` es un rango **vacio**,
      y un rango vacio no se solapa con nada, asi que una estancia de cero
      noches no chocaba ni consigo misma ni ocupaba ningun dia en el
      calendario. El cliente lo vio el 09/10/2026 reservando dos veces el 17.
    */
    if (esEstancia && fechaSalida <= formatDateInput(selectedDate)) {
      addToast(
        tx("La salida tiene que ser al menos el día siguiente a la llegada"),
        "error",
      );
      return;
    }
    if (esEstancia && salidaComoFecha) {
      const noches = Math.round(
        (new Date(salidaComoFecha).setHours(0, 0, 0, 0) - new Date(selectedDate).setHours(0, 0, 0, 0)) / 86400000,
      );
      if (noches < nochesMinimas || (nochesMaximas != null && noches > nochesMaximas)) {
        addToast(
          nochesMaximas != null
            ? tx`La estancia tiene que ser de ${nochesMinimas} a ${nochesMaximas} noches (lo configuraste en Huéspedes temporales)`
            : tx`La estancia tiene que ser de al menos ${nochesMinimas} noches (lo configuraste en Huéspedes temporales)`,
          "error",
        );
        return;
      }
    }
    const fechaHastaStr = esEstancia ? formatDateIso(fechaSalida) : fechaStr;

    const visita = {
      id: Date.now(),
      tipo: tipoSeleccionado as VisitaItem["tipo"],
      nombre: nombre.trim(),
      ci: identificacion.trim(),
      estado: nacenDentro ? "Ingresado" : "Programada",
      instruccionDocumento: verificaEsta
        ? ("verificar" as const)
        : ("no_verificar" as const),
      aviso,
      tieneVehiculo: tieneVehiculo && vehiculos.some((v) => v.placa.trim()),
      fechaDesde: fechaStr,
      fechaHasta: fechaHastaStr,
      esEvento: false,
      invitados: [
        {
          nombre: nombre.trim(),
          ci: identificacion.trim(),
          esMenor: false,
          llego: esGuardia,
          aprobado: "pendiente",
          horaIngreso: esGuardia ? horaInicio || "00:00" : "",
          horaSalida: "",
        },
        ...acompanantes
          .filter((a) => a.nombre.trim())
          .map((a) => ({
            nombre: a.nombre,
            ci: a.ci,
            esMenor: a.esMenor,
            llego: esGuardia,
            aprobado: "pendiente",
            horaIngreso: esGuardia ? horaInicio || "00:00" : "",
            horaSalida: "",
          })),
      ],
      vehiculos: tieneVehiculo ? vehiculos.filter((v) => v.placa.trim()) : [],
      torre,
      depto,
      personas: parseInt(personas) || 1,
      /*
        Solo la del guardia, que es la hora **real** del ingreso. La franja
        estimada que tecleaba el residente se retiro el 02/10/2026: ademas de
        no pedirla el cliente, nunca llegaba a `crearVisita` --se tecleaba y se
        tiraba--.
      */
      horaEstimadaLlegada: esGuardia ? horaInicio : undefined,
      horaIngreso: esGuardia ? horaInicio : undefined,
      registradoPor: esAdmin
        ? useAuthStore.getState().usuario?.nombre || "Administrador"
        : undefined,
      autorizadoPor: esGuardia ? aprobadoPor : undefined,
      autorizadoPorRol: esGuardia ? "guardia" : undefined,
      anotacionesIngreso: esGuardia ? anotacionesGuardia : "",
      profesion: esProfesional ? profesion : undefined,
      profesionOtro:
        esProfesional && pideOtraProfesion
          ? profesionOtro
          : undefined,
      telefonoResidente: !esGuardia ? telefono : undefined,
      esParaAdministracion,
    };

    const validacion = validar(visita);
    if (!validacion.success) {
      addToast(
        validacion.error.issues[0]?.message ||
          tx("Completa los datos de la visita"),
        "error",
      );
      return;
    }

    /*
      La visita se ata a una unidad real por FK. El guardia y la administracion
      eligen cualquiera del edificio --y para eso hace falta la lista, que
      llega por red--; el residente registra para la suya, que ya viene en la
      sesion. Lo que esto puede o no hacer lo garantiza RLS, no la interfaz.
    */
    if (esGuardiaOAdmin && cargandoUnidades) {
      addToast(tx("Estamos cargando las viviendas. Prueba en un momento."), "error");
      return;
    }

    const unidadDestino = esGuardiaOAdmin
      ? resolverUnidad(torre, depto)
      : rolActivo === "trabajador"
        ? // El profesional permanente no tiene membresía: su vivienda es la ubicación (18/11/2026).
          ubicacionActiva?.unidadId && ubicacionActiva.condominioId
          ? { unidadId: ubicacionActiva.unidadId, condominioId: ubicacionActiva.condominioId }
          : undefined
        : unidadDeLaSesion
          ? {
              unidadId: unidadDeLaSesion.unidadId,
              condominioId: unidadDeLaSesion.condominioId,
            }
          : undefined;

    // Hueco 36: de cada menor se dice con quién viene y qué es de él.
    if (
      tipoSeleccionado !== "huesped-temporal" &&
      acompanantes.some((a) => a.esMenor && a.nombre.trim() && !a.parentesco)
    ) {
      addToast(tx("Di qué es del menor el adulto con quien viene (padre, madre…)."), "error");
      return;
    }

    if (tipoSeleccionado === "permanente" && !diasTrabajo.length) {
      addToast(tx("Elige al menos un día en que viene."), "error");
      return;
    }

    if (
      tipoSeleccionado === "permanente" &&
      conCuenta &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
    ) {
      addToast(tx("Para darle cuenta en la app, escribe su correo."), "error");
      return;
    }

    if (!unidadDestino && !sinVivienda) {
      addToast(
        esGuardiaOAdmin
          ? tx("No pudimos identificar la unidad de la visita. Elige torre y departamento.")
          : tx("No pudimos identificar tu vivienda. Vuelve a entrar a la aplicación."),
        "error",
      );
      return;
    }

    /*
      La posición del adulto con quien viene un menor, contada como la cuenta
      `crearVisita`: el titular es el 0 y los acompañantes sin nombre no se
      guardan. Si el elegido se quedó sin nombre, responde el titular.
    */
    const conNombre = acompanantes.flatMap((a, i) => (a.nombre.trim() ? [i] : []));
    const ordenDelAdulto = (conQuien?: number) => {
      const posicion = conQuien === undefined ? -1 : conNombre.indexOf(conQuien);
      return posicion === -1 ? 0 : posicion + 1;
    };

    /*
      Con un huésped alojado, las visitas de amigos las anuncia el huésped
      (10/11/2026, decidido con el cliente). La base lo frena para quien solo
      es de la vivienda; quien además administra o hace portería pasa por ahí
      como personal, así que la pantalla del propietario lo pregunta aquí.
    */
    const fechaIso = fechaParaBase(fechaStr);
    if (esHuespedTemporal && unidadDestino?.unidadId && fechaIso && fechaSalida && !guardarAunqueHayaAmigos.current) {
      enviando.current = true;
      try {
        const pisadas = await visitasDeAmigosEn(unidadDestino.unidadId, fechaIso, fechaSalida);
        if (pisadas.length) {
          setAmigosEnLaEstancia(pisadas);
          enviando.current = false;
          return;
        }
      } catch (e) {
        addToast(mensajeDeError(e, tx("No se pudo comprobar si hay visitas en esas fechas")), "error");
        enviando.current = false;
        return;
      }
    }
    guardarAunqueHayaAmigos.current = false;
    if (!esGuardiaOAdmin && !esHuesped && tipoSeleccionado === "amigos" && unidadDestino?.unidadId && fechaIso) {
      // Mientras se pregunta, un segundo toque no vuelve a entrar.
      enviando.current = true;
      try {
        const hasta = await huespedAlojadoHasta(unidadDestino.unidadId, fechaIso);
        if (hasta) {
          addToast(
            tx`La vivienda tiene un huésped alojado hasta el ${formatDateIso(hasta)}: las visitas de amigos o familia las anuncia el huésped. Si es un técnico o la limpieza, anúnciala como «Visita temporal».`,
            "error",
          );
          enviando.current = false;
          return;
        }
      } catch (e) {
        addToast(mensajeDeError(e, tx("No se pudo comprobar si hay un huésped alojado")), "error");
        enviando.current = false;
        return;
      }
    }

    enviando.current = true;
    crearVisita({
      // Sin vivienda (administración, o profesional sin torre ni depto) el
      // edificio es el activo: iba vacío y la base respondía «invalid input
      // syntax for type uuid» (Para Claude 162, 29/10/2026).
      condominioId: unidadDestino?.condominioId || condominioId,
      unidadId: sinVivienda ? null : (unidadDestino?.unidadId ?? null),
      tipo: tipoHaciaBase(tipoSeleccionado as VisitaItem["tipo"]),
      estado: nacenDentro ? "ingresada" : "programada",
      paraAdministracion: sinVivienda,
      fechaDesde: fechaStr,
      /*
        Un profesional permanente no tiene día de salida. Se le ponía el mismo
        día de la entrada, y la base --que deja a la portería ver «hoy, mañana
        y la permanente, que no caduca»-- lo daba por caducado al día
        siguiente: la empleada de la casa desaparecía de la lista del guardia.
      */
      fechaHasta:
        tipoSeleccionado === "permanente" ? undefined : fechaHastaStr,
      /*
        Lo que el anfitrion dijo en el contador, que hasta el 09/10/2026 se
        tiraba aqui mismo: viajaban los `invitados` --uno por acompañante con
        nombre-- y el total no. Solo para una estancia: en una visita normal
        no hay preregistro que limitar.
      */
      huespedesPrevistos:
        esHuespedTemporal && fijarCuantos ? cuantasPersonas : undefined,
      plataforma: esHuespedTemporal ? plataforma : undefined,
      /*
        Y cuantos de ellos son menores, que se perdia por el mismo sitio: la
        ficha de un menor sin nombre no se crea, asi que de «1 menor» no
        quedaba nada. El cliente lo eligio asi el 09/10/2026, frente a crear
        fichas vacias ya marcadas.
      */
      menoresPrevistos:
        esHuespedTemporal && fijarCuantos ? cantidadMenores : undefined,
      traeMascota: esHuespedTemporal ? traeMascota : undefined,
      /*
        En una estancia, los vehículos que dijo el anfitrión son el tope del
        preregistro; las placas las pone el huésped.
      */
      vehiculosPrevistos:
        esHuespedTemporal && tieneVehiculo ? cantidadVehiculos : undefined,
      horaEstimadaLlegada: esGuardia ? horaInicio : undefined,
      instruccionDocumento: verificaEsta ? "verificar" : "no_verificar",
      aviso:
        aviso === "notificar_y_anunciar"
          ? "notificar_y_anunciar"
          : "solo_notificar",
      // «Otros» abre un campo para escribirla, y lo escrito se tiraba.
      profesion: esProfesional ? profesionEscrita : undefined,
      diasTrabajo:
        tipoSeleccionado === "permanente" ? diasTrabajo : undefined,
      autorizadaPorNombre: esGuardia ? aprobadoPor : undefined,
      anotacionesIngreso: esGuardia ? anotacionesGuardia : undefined,
      invitados: [
        {
          /*
            Si el anfitrion no escribio nombre --en una estancia ya no es
            obligatorio-- el titular nace «por confirmar» y lo rellena el
            huesped al abrir su preregistro. Es el mismo nombre que pone la
            importacion del calendario de Airbnb, que tampoco lo recibe.

            Lo que no puede faltar es la fila: `crearVisita` rechaza una
            estancia sin invitados, y el dia que falto el titular el preregistro
            entero fallo con un 409.
          */
          nombre: nombre.trim() || tx("Huésped por confirmar"),
          documentoNumero: identificacion.trim(),
          /*
            El tipo de documento se elegia en el formulario y **no se guardaba**:
            `tipoId` no salia de la pantalla. Asi que el invitado quedaba con el
            numero y sin decir de que documento es, y la pantalla de detalle
            ensenaba «No especificado» por mucho que el guardia lo hubiera puesto.

            El selector ya guarda la clave de la base, con las opciones del
            país del edificio (`documento_del_pais`, 25/10/2026).
          */
          tipoDocumento: (tipoId || undefined) as ReglaDeDocumento["tipo"] | undefined,
          // Se pedían en el formulario y no viajaban a ningún sitio.
          correo: email.trim() || undefined,
          telefono: telefono.trim() || undefined,
        },
        ...acompanantes
          .filter((a) => a.nombre.trim())
          .map((a) => ({
            nombre: a.nombre.trim(),
            documentoNumero: a.ci,
            esMenor: a.esMenor,
            responsableOrden: a.esMenor ? ordenDelAdulto(a.conQuien) : undefined,
            parentesco: a.esMenor ? a.parentesco : undefined,
          })),
      ],
      vehiculos: tieneVehiculo
        ? vehiculos
            .filter((v) => v.placa.trim())
            .map((v) => ({
              placa: v.placa.trim(),
              // Sin elegir --la lista aun no habia llegado al añadirlo--, el
              // primero que ofrece. Los codigos de la lista son los del enum.
              tipo: (v.tipo || primerTipoDeVehiculo || undefined) as
                | Database["public"]["Enums"]["tipo_vehiculo"]
                | undefined,
              // Como en el preregistro (hueco 27): opcionales.
              marca: v.marca?.trim() || undefined,
              color: v.color?.trim() || undefined,
            }))
        : [],
    }, {
      // La pantalla de exito solo aparece si la visita quedo guardada. Antes se
      // mostraba de inmediato y, si el guardado fallaba, el usuario veia el
      // mensaje de exito y el error a la vez.
      /*
        Los cupos elegidos se asignan aqui, con la visita ya creada: hasta el
        12/10/2026 se elegian sobre casillas inventadas y no se guardaban en
        ningun sitio.
      */
      onSuccess: (visitaId) => {
        estacionamientosSel.forEach((cupo) => asignarCupo(cupo, visitaId));
        /*
          Las fotos del ingreso se suben con la visita ya creada: la ruta del
          archivo empieza por su id. Hasta el 14/10/2026 el boton de la camara
          solo añadia un texto «foto_123» y no subia nada.
        */
        if (fotosIngreso.length > 0) {
          adjuntarFotosVisita(visitaId, fotosIngreso, "ingreso")
            // La lista ya se leyó sin la foto: se vuelve a pedir al terminar de
            // subirla, o el detalle la enseña vacía (29/10/2026).
            .then(() => void queryClient.invalidateQueries({ queryKey: VISITAS_QUERY_KEY }))
            .catch(() =>
              addToast(
                tx`${tipoSeleccionado === "temporal" || tipoSeleccionado === "permanente" ? tx("El profesional quedó registrado") : tx("La visita quedó guardada")}, pero no se pudieron subir las fotos`,
                "error",
              ),
            );
        }
        /*
          Y su ficha de profesional permanente, unida a esta visita: con
          cuenta le llega el acceso al correo; sin cuenta sale en el
          directorio. Si falla, la visita ya quedó: se dice y se sigue.
        */
        if (tipoSeleccionado === "permanente" && !esGuardiaOAdmin && unidadDestino?.unidadId) {
          agregarTrabajador({
            unidadId: unidadDestino.unidadId,
            nombre: nombre.trim(),
            oficio: profesionEscrita || undefined,
            codigoPais: telefono.trim() ? paisPorDefecto() : undefined,
            telefono: telefono.trim() || undefined,
            conApp: conCuenta,
            correo: email.trim().toLowerCase(),
            puedeContestarCitofono,
            puedeCrearVisitas,
            visitaId,
          })
            .then(async (trabajadorId) => {
              if (!conCuenta) return;
              // La invitación de siempre, con su código (23/11/2026).
              await invitarTrabajador({
                id: trabajadorId,
                correo: email.trim().toLowerCase(),
                nombre: nombre.trim(),
              });
              addToast(tx("Le enviamos la invitación a la app a su correo"), "success");
            })
            .catch((e) => {
              if (conCuenta) {
                addToast(mensajeDeError(e, tx("La visita quedó, pero no se le pudo dar cuenta en la app")), "error");
              }
            });
        }
        setVisitaCreadaId(visitaId);
        setShowSuccess(true);
      },
    });
  };

  // Lo que registra la portería nace ya dentro, siempre (17/11/2026).
  const nacenDentro = entraAlRegistrar({
    esGuardia,
    esEstancia: tipoSeleccionado === "huesped-temporal",
  });

  const cancelarVisitaDeAmigos = async (visitaId: string) => {
    try {
      await eliminarVisita(visitaId);
      void queryClient.invalidateQueries({ queryKey: VISITAS_QUERY_KEY });
      setAmigosEnLaEstancia((lista) => {
        const quedan = (lista ?? []).filter((a) => a.visitaId !== visitaId);
        return quedan.length ? quedan : null;
      });
      addToast(tx("Visita cancelada"), "success");
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo cancelar la visita")), "error");
    }
  };

  return {
    nacenDentro,
    amigosEnLaEstancia,
    cerrarAmigosEnLaEstancia: () => setAmigosEnLaEstancia(null),
    cancelarVisitaDeAmigos,
    guardarAunqueHayaAmigos: () => {
      guardarAunqueHayaAmigos.current = true;
      setAmigosEnLaEstancia(null);
      void handleGuardar();
    },
    // Contexto
    esGuardia,
    esAdmin,
    esHuesped,
    esGuardiaOAdmin,
    esProfesional,
    creando,
    tiposDisponibles,
    torresReales,
    codigosDe,
    cuposDeVisita,
    navigation,

    // Estado del formulario
    diasTrabajo, setDiasTrabajo,
    tipoSeleccionado, setTipoSeleccionado,
    torre, setTorre,
    depto, setDepto,
    personas, setPersonas,
    cantidadMenores, setCantidadMenores,
    fijarCuantos, setFijarCuantos,
    plataforma, setPlataforma,
    selectedDate, setSelectedDate,
    fechaSalida, setFechaSalida,
    nombre, setNombre,
    tipoId, setTipoId,
    tiposDocumento: opcionesDeDocumento(documentos.reglas),
    identificacion, setIdentificacion,
    amigoVerifica, setAmigoVerifica,
    /** La portería registra un amigo y el edificio le pide el documento. */
    porteriaPideDocumento,
    email, setEmail,
    telefono, setTelefono,
    conCuenta, setConCuenta,
    puedeContestarCitofono, setPuedeContestarCitofono,
    puedeCrearVisitas, setPuedeCrearVisitas,
    horaInicio, setHoraInicio,
    profesion, setProfesion, oficios, pideOtraProfesion,
    profesionOtro, setProfesionOtro,
    tieneVehiculo, setTieneVehiculo,
    cantidadVehiculos, setCantidadVehiculos,
    vehiculos, setVehiculos,
    acompanantes, setAcompanantes,
    aviso, setAviso,
    aprobadoPor, setAprobadoPor,
    anotacionesGuardia, setAnotacionesGuardia,
    traeMascota,
    setTraeMascota,
    visitaCreadaId,
    showSuccess,
    esParaAdministracion, setEsParaAdministracion,
    showAvisoMenores, setShowAvisoMenores,
    fotosIngreso, setFotosIngreso,
    estacionamientosSel, setEstacionamientosSel,
    torreYDeptoOpcionales,

    handleGuardar,
    /** Lo que falta o está mal, por campo, para pintarlo debajo de cada uno. */
    errores,
    tipoPreseleccionado,
    salidaComoFecha,
    alElegirRango,
    llegadaElegida,
    borrarFechas,
    nochesMinimas,
    aforoDelAlojamiento,
    /** Límites del edificio que esta reserva pasa: se avisa, no se bloquea (KT 4.1). */
    avisosDelEdificio,
    nochesMaximas,
    estacionamientosHuesped,
    diasOcupados: ocupados,
    /*
      Mientras llegan los días ocupados, el calendario los pintaba libres y se
      podían elegir (13/11/2026): la pantalla espera a tenerlos.
    */
    cargaDeOcupados: estadoDe(consultaDeOcupados),
    cuantasPersonas,
    tieneSuscripcion,
    /** Sin esto, «activa la renta corta» salía un momento a quien la tiene. */
    cargandoSuscripcion,
    /*
      Lo que decide cómo se guarda --la suscripción, si se verifica el
      documento (que vale «sí» mientras no llega), los límites del edificio--
      todavía no ha llegado: no se deja guardar con valores supuestos.
    */
    cargandoReglas:
      cargandoSuscripcion ||
      cargandoVerificarDocumento ||
      cargandoLimites ||
      (esGuardia && documentoDeAmigos.cargando),
  };
}
