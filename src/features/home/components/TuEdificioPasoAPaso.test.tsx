import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { PasoParaEmpezar } from "../helpers/pasosParaEmpezar";

/**
 * «Tu edificio, paso a paso» de la administración (22/12/2026, FigJam #1, #10
 * y #12): sin «No aplica», que quitaba el paso al primer toque, y con la línea
 * que dice que la tarjeta es temporal. La portería conserva su «No aplica».
 */
const descartar = vi.fn();
let rol = "administrador";

const PASOS: PasoParaEmpezar[] = [
  { id: "torres", texto: "Crea las torres y sus departamentos", hecho: true },
  { id: "reglamento", texto: "Sube el reglamento", hecho: false, destino: { ruta: "AdministradorPermisos" } },
];
const conPasos = () => ({ pasos: PASOS, carga: { cargando: false } });

vi.mock("@/stores", () => ({
  useAuthStore: (elegir: (s: { rolActivo: string }) => unknown) => elegir({ rolActivo: rol }),
}));
vi.mock("@/shared/hooks", () => ({ useNavegacion: () => ({}) }));
vi.mock("@/navigation/helpers/navigation.helpers", () => ({ navigateToRoute: vi.fn() }));
vi.mock("../hooks/usePasosDescartados", () => ({
  usePasosDescartados: () => ({ descartados: [], descartar }),
}));
vi.mock("../hooks/usePasosParaEmpezar", () => ({
  usePasosDelAdministrador: conPasos,
  usePasosDelGuardia: conPasos,
  usePasosDelPropietario: conPasos,
}));

const { TuEdificioPasoAPaso } = await import("./TuEdificioPasoAPaso");

const AVISO =
  "Esta sección desaparecerá cuando termines todos los pasos para configurar tu edificio. Después podrás editarlo desde el menú Viviendas.";

beforeEach(() => descartar.mockClear());

describe("la tarjeta de pasos según el rol", () => {
  it("la administración no tiene «No aplica» y lee que la tarjeta es temporal", () => {
    rol = "administrador";
    render(<TuEdificioPasoAPaso />);
    expect(screen.getByText("Tu edificio, paso a paso")).toBeDefined();
    expect(screen.getByText(AVISO)).toBeDefined();
    expect(screen.getByRole("button", { name: "Sube el reglamento, pendiente" })).toBeDefined();
    expect(screen.queryByText("No aplica")).toBeNull();
  });

  it("y puede seguir ocultando la tarjeta entera", () => {
    rol = "administrador";
    render(<TuEdificioPasoAPaso />);
    fireEvent.click(screen.getByRole("button", { name: "Ocultar esta tarjeta" }));
    expect(descartar).toHaveBeenCalledWith("tarjeta");
  });

  it("la portería conserva «No aplica» y no lleva el aviso del edificio", () => {
    rol = "guardia";
    render(<TuEdificioPasoAPaso />);
    expect(screen.getByText("Tu puesto, paso a paso")).toBeDefined();
    expect(screen.queryByText(AVISO)).toBeNull();
    fireEvent.click(screen.getByText("No aplica"));
    expect(descartar).toHaveBeenCalledWith("reglamento");
  });
});
