import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { textoCompleto } from "@/pruebas/texto";
import type { VisitaItem } from "@/shared/types";

/**
 * La pantalla de Visitas, por rol.
 *
 * Es la que el cliente pidió analizar entera --«analiza toda la pantalla
 * mejor»-- y donde salieron dos controles que no podían hacer nada. El
 * arreglo vive en `permisosDeVisitas`, que ya tiene sus casos; lo que **no**
 * comprobaba nadie es que la pantalla los use. Arreglé `mostrarTipoTabs` en
 * el hook y que la pantalla lo mirara dependía de que me acordara.
 *
 * Aquí se monta la pantalla de verdad: los filtros y los permisos corren sin
 * doblar, y solo se doblan las fuentes de datos.
 */
let rol = "huesped-temporal";
let visitas: VisitaItem[] = [];
/** Si la lista todavía no llegó, o si falló. */
let cargandoVisitas = false;
let errorDeVisitas: Error | null = null;

/*
  React Query doblado entero: las fuentes de datos ya vienen dobladas por
  hook, asi que aqui solo estorbaria pidiendo un `QueryClientProvider`. Se
  devuelven los tres que la pantalla y sus hijos usan; si falta uno, vitest lo
  dice por su nombre, que es una forma comoda de descubrir el arbol.
*/
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: null, isLoading: false }),
  useMutation: () => ({ mutate: () => {}, mutateAsync: async () => {}, isPending: false }),
  useQueryClient: () => ({ invalidateQueries: () => {}, setQueryData: () => {} }),
}));
vi.mock("@/stores", () => ({
  useAuthStore: (selector: (e: unknown) => unknown) =>
    selector({
      rolActivo: rol,
      modo: "real",
      // La vivienda con la que se entró.
      unidades: [{ unidadId: "u1", codigo: "102" }],
      condominios: [],
    }),
  useUbicacionStore: (selector: (e: unknown) => unknown) =>
    selector({ ubicaciones: [{ codigo: "102", favorito: true }] }),
  useAdminStore: (selector: (e: unknown) => unknown) =>
    selector({ estacionamientosVisitantes: { total: 1, ocupados: 0 } }),
  useUIStore: (selector?: (e: unknown) => unknown) => {
    const estado = { addToast: () => {} };
    return selector ? selector(estado) : estado;
  },
}));
/*
  Los parámetros de la base se doblan con sus valores actuales (claves.txt de
  configuracion_plataforma): la prueba es de la pantalla, no de la tabla. Una
  clave que no esté aquí revienta, igual que en la app.
*/
const PARAMETROS: Record<string, unknown> = {
  preregistro_alerta_dias: 3,
  porteria_dias_a_la_vista: 2,
  verificaciones_aviso_quedan: 5,
  verificaciones_paquete_tamano: 10,
  personas_vehiculos_tope: 99,
};
const parametro = (clave: string) => {
  if (!(clave in PARAMETROS)) throw new Error(`Parámetro sin doblar: ${clave}`);
  return PARAMETROS[clave];
};
const parametrosDeLaBase = () => ({
  listo: true,
  numero: (clave: string) => parametro(clave) as number,
  texto: (clave: string) => parametro(clave) as string,
  booleano: (clave: string) => parametro(clave) as boolean,
  lista: (clave: string) => parametro(clave) as unknown[],
});
vi.mock("@/shared/hooks", () => ({
  useParametrosDeLaBase: () => parametrosDeLaBase(),
  useUnidadActiva: () => ({ unidadId: "u1", codigo: "102" }),
  /*
    `torres` y `codigosDe` los usa el panel de filtros para llenar sus dos
    desplegables. Antes eran listas fijas --«Torre 1», «Torre 2», «Torre 3»--
    y se podia filtrar por una torre que no existe en este condominio.
  */
  useUnidadesDisponibles: () => ({
    resolverUnidad: () => ({ unidadId: "u1" }),
    torres: ["1", "2"],
    codigosDe: () => ["101", "102", "205"],
  }),
  useCondominioActivo: () => "c1",
  // Un guardia sin garita (o fuera de la portería): sin límite (10/12/2026).
  useAmbitoDeGarita: () => ({ torreIds: null, garita: "", cargando: false, acotado: false }),
  /*
    La navegacion tipada. Se dobla porque el doble de un modulo lo reemplaza
    **entero**: al aparecer un export nuevo en `@/shared/hooks`, las nueve
    pruebas de este archivo se cayeron con «No "useNavegacion" export is
    defined on the mock», que no dice nada de la pantalla.
  */
  useNavegacion: () => ({
    navigate: () => {},
    goBack: () => {},
    // La pantalla pone su propio boton en la cabecera.
    setOptions: () => {},
    addListener: () => () => {},
  }),
  useParametros: () => undefined,
}));
vi.mock("@/features/propietario/hooks/useHuespedesTemporales", () => ({
  useHuespedesTemporales: () => ({
    tieneSuscripcion: true,
    showPayment: false,
    setShowPayment: () => {},
    precio: null,
    pagoSimulado: true,
    irAlPago: () => {},
    confirmarPago: () => {},
    paymentLoading: false,
  }),
}));
vi.mock("@/features/visitas/hooks", async (original) => ({
  ...((await original()) as Record<string, unknown>),
  useVisitas: () => ({
    // La pantalla lo llama `items`, no `visitas`.
    items: visitas,
    cargando: cargandoVisitas,
    error: errorDeVisitas,
    refrescar: () => {},
    actualizarVisita: () => {},
    registrarAnuncio: () => {},
    eliminarVisita: async () => {},
    eliminandoVisita: false,
    marcarLlegadaInvitado: () => {},
    registrarHoraInvitado: () => {},
    verificarDocumentoInvitado: () => {},
    actualizarInvitado: () => {},
    adjuntarFotosVisita: () => {},
    reportarTraSire: () => {},
    aceptarTerminos: () => {},
    verificarAntecedentes: () => {},
  }),
  useEstacionamientosVisita: () => ({ porVisita: {}, cupos: [] }),
}));

const { VisitasHistorialScreen } = await import("./VisitasHistorialScreen");

const visita = (parcial: Partial<VisitaItem> = {}): VisitaItem =>
  ({
    uuid: "v1",
    id: 1,
    nombre: "Lucía Fernández",
    tipo: "amigos",
    depto: "102",
    torre: "1",
    estado: "Programada",
    invitados: [],
    fechaDesde: "25/09/2026",
    ...parcial,
  }) as unknown as VisitaItem;

beforeEach(() => {
  rol = "huesped-temporal";
  visitas = [];
  cargandoVisitas = false;
  errorDeVisitas = null;
});

describe("la pantalla de visitas de un huésped", () => {
  it("no pinta una barra de una sola pestaña", () => {
    /*
      Sin reservas de huesped, «Todos» y «Visitas» enseñarian lo mismo, asi
      que el hook deja una sola pestaña. La pantalla la pintaba igual: se leia
      «Visitas», se pulsaba «Visitas», y seguia en «Visitas».
    */
    render(<VisitasHistorialScreen />);
    expect(screen.queryByText(textoCompleto("Huéspedes"))).toBeNull();
    expect(screen.queryByText(textoCompleto("Todos"))).toBeNull();
  });

  it("y al propietario sí se la pinta, porque tiene tres", () => {
    // Control: si un dia `mostrarTipoTabs` se quedara siempre en falso, la
    // barra desapareceria para todos y esta prueba lo dice.
    rol = "propietario";
    render(<VisitasHistorialScreen />);
    expect(screen.getByText(textoCompleto("Huéspedes"))).toBeDefined();
  });

  it("no le ofrece filtrar por torre ni por departamento", async () => {
    /*
      Con el panel **abierto**: empieza plegado, asi que una prueba que no lo
      abra pasa sin comprobar nada. Lo descubri porque el caso de la porteria
      --el control positivo-- fallaba por lo mismo.
    */
    render(<VisitasHistorialScreen />);
    await userEvent.click(screen.getByRole("button", { name: "Mostrar filtros" }));

    expect(screen.queryByText(textoCompleto("Torre"))).toBeNull();
    expect(screen.queryByText(textoCompleto("Departamento"))).toBeNull();
  });

  it("y a la portería sí, que mira el edificio entero", async () => {
    rol = "guardia";
    render(<VisitasHistorialScreen />);
    await userEvent.click(screen.getByRole("button", { name: "Mostrar filtros" }));

    expect(screen.getAllByText(textoCompleto("Torre")).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(textoCompleto("Departamento")).length,
    ).toBeGreaterThan(0);
  });

  it("y el botón que los despliega dice qué hace", async () => {
    /*
      Solo lleva un icono. Sin etiqueta, un lector de pantalla lee «boton» y
      ya; y sin `aria-expanded`, tampoco si lo que despliega esta abierto.
    */
    render(<VisitasHistorialScreen />);
    const boton = screen.getByRole("button", { name: "Mostrar filtros" });
    expect(boton.getAttribute("aria-expanded")).toBe("false");

    await userEvent.click(boton);
    expect(
      screen.getByRole("button", { name: "Ocultar filtros" }),
    ).toBeDefined();
  });

  it("le ofrece registrar amigos y profesional temporal, y nada más", () => {
    /*
      Un huesped no da de alta un profesional permanente ni una reserva de
      huesped: eso es del dueño de la vivienda.
    */
    render(<VisitasHistorialScreen />);
    expect(screen.getByText(textoCompleto("Amigos - Familiares"))).toBeDefined();
    expect(screen.getByText(textoCompleto("Profesional Temporal"))).toBeDefined();
    expect(screen.queryByText(textoCompleto("Profesional Permanente"))).toBeNull();
    expect(screen.queryByText(textoCompleto("Huésped Temporal"))).toBeNull();
  });
});

describe("los filtros de la lista", () => {
  it("cuentan lo que se ve, no lo que hay", () => {
    visitas = [
      visita({ id: 1, uuid: "a", estado: "Programada" }),
      visita({ id: 2, uuid: "b", estado: "Finalizado", nombre: "Juan Pérez" }),
    ];
    render(<VisitasHistorialScreen />);
    expect(screen.getByText(textoCompleto("Mostrando 2 de 2 visitas"))).toBeDefined();
  });

  it("y los chips de estado filtran de verdad", async () => {
    /*
      A diferencia de los de zonas comunes, que alimentaban una lista que
      nadie pintaba (hallazgo 31). Estos si: se comprueba con el contador, que
      sale de la misma lista que se pinta.
    */
    visitas = [
      visita({ id: 1, uuid: "a", estado: "Programada" }),
      visita({ id: 2, uuid: "b", estado: "Finalizado", nombre: "Juan Pérez" }),
    ];
    render(<VisitasHistorialScreen />);

    // Desde el 27/10/2026 la tarjeta también dice su estado (hueco 37): el
    // primero que se pinta es el chip del filtro, que va arriba.
    await userEvent.click(screen.getAllByText(textoCompleto("Finalizado"))[0]);
    expect(screen.getByText(textoCompleto("Mostrando 1 de 2 visitas"))).toBeDefined();
    expect(screen.getByText(/Juan Pérez/)).toBeDefined();
    expect(screen.queryByText(/Lucía Fernández/)).toBeNull();
  });

  it("sin visitas lo dice, y no deja la lista en blanco", () => {
    render(<VisitasHistorialScreen />);
    expect(screen.getByText(/No hay visitas/)).toBeDefined();
  });
});

describe("la lista de la portería", () => {
  /*
    Partida en Hoy, Dentro y Mañana (11/10/2026). El reloj va fijo: «hoy» sale
    del teléfono, y sin fijarlo la prueba caduca al día siguiente.
  */
  const tres = () => [
    visita({ uuid: "a", id: 1, nombre: "Llega mañana", fechaDesde: "12/10/2026" }),
    visita({ uuid: "b", id: 2, nombre: "Ya entró", estado: "Ingresado" }),
    visita({ uuid: "c", id: 3, nombre: "Llega hoy", fechaDesde: "11/10/2026" }),
  ];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 11, 10, 0));
  });

  it("sale en tres grupos, con quien llega hoy primero", () => {
    rol = "guardia";
    visitas = tres();
    render(<VisitasHistorialScreen />);

    const titulos = screen
      .getAllByRole("heading")
      .map((t) => t.textContent ?? "");
    expect(titulos).toEqual(["Hoy1", "Dentro1", "Mañana1"]);
    vi.useRealTimers();
  });

  it("y a un vecino no se le parte: su lista va seguida", () => {
    rol = "propietario";
    visitas = tres();
    render(<VisitasHistorialScreen />);

    expect(screen.queryAllByRole("heading")).toHaveLength(0);
    expect(screen.getByText(textoCompleto("Llega hoy"))).toBeDefined();
    vi.useRealTimers();
  });
});

describe("mientras la lista no ha llegado (13/11/2026)", () => {
  /*
    El cliente: «en muchas pantallas no hay estados de carga». Aquí se veía
    «No hay visitas» y «Mostrando 0 de 0» mientras cargaba, y para siempre si
    fallaba: un edificio sin visitas y una lista que no llegó se pintaban igual.
  */
  it("no dice que no hay visitas: enseña la silueta", () => {
    rol = "propietario";
    cargandoVisitas = true;
    render(<VisitasHistorialScreen />);

    expect(screen.queryByText(textoCompleto("No hay visitas"))).toBeNull();
    expect(screen.queryByText(/Mostrando 0 de 0/)).toBeNull();
    expect(screen.getByLabelText(/Cargando las visitas/)).toBeDefined();
  });

  it("si falla, lo dice y deja reintentar", () => {
    rol = "propietario";
    errorDeVisitas = new Error("sin red");
    render(<VisitasHistorialScreen />);

    expect(screen.queryByText(textoCompleto("No hay visitas"))).toBeNull();
    expect(screen.getByText(/No se pudo cargar las visitas/)).toBeDefined();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeDefined();
  });

  it("y con la lista ya llegada y vacía, sí lo dice (control)", () => {
    rol = "propietario";
    render(<VisitasHistorialScreen />);
    expect(screen.getByText(textoCompleto("No hay visitas"))).toBeDefined();
  });
});
