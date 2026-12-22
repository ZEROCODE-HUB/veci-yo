import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * El Inicio de la administración, simplificado (22/12/2026, FigJam #12, #13 y
 * #14): sin «Gestión y Renta Corta» --llega desde Viviendas-- y con «Ver
 * detalle» y «Registrar» dentro de la tarjeta de tráfico. La portería sigue
 * con su «Gestión y Renta Corta» y su tabla aparte.
 */
let papel: "admin" | "guardia" = "admin";
let veRecaudacion = true;

vi.mock("@/shared/hooks", () => ({
  useNavegacion: () => ({ navigate: vi.fn() }),
  useCondominioActivo: () => "c1",
  useParametrosDeLaBase: () => ({ listo: false, numero: () => 0 }),
}));
/*
  La recaudación sale de la base: aquí se dobla lo que responde. Quién la ve
  lo decide `puede_ver_recaudacion`, que se prueba en RLS.
*/
vi.mock("@/features/inquilino-lider/services/cuadroHonor.repo", () => ({
  puedeVerRecaudacion: async () => veRecaudacion,
  obtenerResumenCuotas: async () => [
    {
      mes: "Diciembre 2026",
      periodo: "2026-12-01",
      moneda: "BOB",
      esperado: 1000,
      recibido: 750,
      alDia: 3,
      atrasados: 1,
      porcentaje: 75,
      tieneCuota: true,
    },
    {
      mes: "Noviembre 2026",
      periodo: "2026-11-01",
      moneda: "BOB",
      esperado: 1000,
      recibido: 1000,
      alDia: 4,
      atrasados: 0,
      porcentaje: 100,
      tieneCuota: true,
    },
  ],
  obtenerPuntualidadCuotas: async () => [],
}));
vi.mock("@/navigation/helpers/navigation.helpers", () => ({ navigateToRoute: vi.fn() }));
vi.mock("@/features/zonas/services/zonas.repo", () => ({ obtenerReservas: async () => [] }));
vi.mock("@/features/zonas/hooks/usePuedeAprobarReservas", () => ({ usePuedeAprobarReservas: () => false }));
vi.mock("@/features/zonas/components", () => ({ MisReservas: () => null }));
vi.mock("@/features/visitas/components/RecordatoriosDePreregistro", () => ({ RecordatoriosDePreregistro: () => null }));
vi.mock("@/features/perfil/components/turno/AvisoFinDeTurno", () => ({ AvisoFinDeTurno: () => null }));
vi.mock("./TuEdificioPasoAPaso", () => ({ TuEdificioPasoAPaso: () => null }));
vi.mock("./BuscarEnPorteria", () => ({ BuscarEnPorteria: () => null }));
vi.mock("./HoyDeMisViviendas", () => ({ HoyDeMisViviendas: () => null }));
vi.mock("./AvisosDeMisHuespedes", () => ({ AvisosDeMisHuespedes: () => null }));
vi.mock("./EstacionamientosDeVisitaModal", () => ({ EstacionamientosDeVisitaModal: () => null }));
vi.mock("../hooks/useInquilinoLiderHome", () => ({
  useInquilinoLiderHome: () => ({
    estacionamientos: { total: 2, ocupados: 1 },
    cargandoEstacionamientos: false,
    esAdmin: papel === "admin",
    esGuardia: papel === "guardia",
    esResidente: false,
    sinPropiedades: false,
    esHuesped: false,
    esTrabajador: false,
    noResidente: false,
    esSoloResidente: false,
    puedeVerTrafico: true,
    nombre: "",
    planDia: "Hoy",
    modoIngreso: true,
    barraPopup: null,
    parkingOpen: false,
    sourceData: [],
    diasParaGratitud: undefined,
    reputacionInsignias: [],
    cargaIngresos: { cargando: false },
    cargaTrafico: { cargando: false },
    cargaGratitud: { cargando: false },
    cargaInsignias: { cargando: false },
    visitas: [],
    HORAS_TURNO: ["06:00", "07:00"],
    COLOR_FAMILIARES: "",
    COLOR_TEMPORAL: "",
    usadoFamiliar: [],
    usadoTemporal: [],
    usadoVehiculos: [],
    usadoPorHora: [],
    maxVal: 0,
    setPlanDia: vi.fn(),
    setModoIngreso: vi.fn(),
    setBarraPopup: vi.fn(),
    setParkingOpen: vi.fn(),
  }),
}));

const { InquilinoLiderHome } = await import("./InquilinoLiderHome");

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InquilinoLiderHome />
    </QueryClientProvider>,
  );

/** La tarjeta (el `View` con sombra) que contiene un texto. */
const tarjetaDe = (texto: string) => {
  let nodo: HTMLElement | null = screen.getByText(texto);
  while (nodo && !nodo.style.boxShadow) nodo = nodo.parentElement;
  if (!nodo) throw new Error(`«${texto}» no está en ninguna tarjeta`);
  return nodo;
};

beforeEach(() => {
  papel = "admin";
  veRecaudacion = true;
});

describe("el Inicio de la administración", () => {
  it("no tiene «Gestión y Renta Corta»", () => {
    montar();
    expect(screen.queryByText("Gestión y Renta Corta")).toBeNull();
    expect(screen.getByText("Directorio de Propiedades")).toBeDefined();
    expect(screen.getByText("Asignación de guardias de seguridad")).toBeDefined();
  });

  it("tiene «Ver detalle» y «Registrar» dentro de la tarjeta de tráfico", () => {
    montar();
    const trafico = tarjetaDe("Tráfico de Ingresos y Salidas");
    expect(within(trafico).getByText("Ingresos, salidas y reservas")).toBeDefined();
    expect(within(trafico).getByText("Ver detalle")).toBeDefined();
    expect(within(trafico).getByText("Registrar")).toBeDefined();
    expect(screen.getAllByText("Ingresos, salidas y reservas")).toHaveLength(1);
  });
});

describe("la recaudación de la cuota en el Inicio de la administración", () => {
  it("enseña el carrusel del Cuadro de Honor, mes a mes, y el enlace al detalle", async () => {
    montar();
    expect(await screen.findByText("Cuota de administración por mes")).toBeDefined();
    // Las tarjetas se pintan al medir el ancho, que jsdom no da: basta con que
    // haya meses (sin ellos diría «Todavía no hay meses de cuota.»).
    expect(await screen.findByLabelText("Ver la cuota de Diciembre 2026")).toBeDefined();
    expect(screen.getByText("Ver el detalle en el Cuadro de Honor")).toBeDefined();
  });

  it("si la base dice que no la puede ver, no se pinta", async () => {
    veRecaudacion = false;
    montar();
    expect(await screen.findByText("Directorio de Propiedades")).toBeDefined();
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText("Cuota de administración por mes")).toBeNull();
  });

  it("la portería no la tiene", async () => {
    papel = "guardia";
    montar();
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText("Cuota de administración por mes")).toBeNull();
  });
});

describe("el Inicio de la portería", () => {
  it("conserva «Gestión y Renta Corta» y su tabla en otra tarjeta, con las reservas", () => {
    papel = "guardia";
    montar();
    expect(screen.getByText("Gestión y Renta Corta")).toBeDefined();
    const trafico = tarjetaDe("Tráfico de Ingresos y Salidas");
    expect(within(trafico).queryByText("Ingresos, salidas y reservas")).toBeNull();
    const tabla = tarjetaDe("Ingresos, salidas y reservas");
    expect(within(tabla).getByText("Reservas")).toBeDefined();
    expect(screen.getByText("Correspondencia")).toBeDefined();
    expect(screen.getByText("Estacionamientos de visita")).toBeDefined();
  });
});
