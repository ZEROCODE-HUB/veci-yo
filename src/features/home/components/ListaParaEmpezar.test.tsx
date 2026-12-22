import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  pasosDelAdministrador,
  type DatosDelAdministrador,
  type PasoParaEmpezar,
} from "../helpers/pasosParaEmpezar";

/**
 * «Tu edificio, paso a paso» (16/11/2026). El cliente: «una card indicando la
 * lista de cosas que debe hacer… que le lleve a la pantalla, y ya».
 */
const navegar = vi.fn();

vi.mock("@/shared/hooks", () => ({
  useNavegacion: () => ({}),
}));
vi.mock("@/navigation/helpers/navigation.helpers", () => ({
  navigateToRoute: (_n: unknown, ruta: string, params?: object) => navegar(ruta, params),
}));

const { ListaParaEmpezar } = await import("./ListaParaEmpezar");

const LISTA = { cargando: false };

const EDIFICIO_VACIO: DatosDelAdministrador = {
  condominioCompleto: false,
  torres: 0,
  viviendas: 0,
  viviendasConPropietario: 0,
  estacionamientos: 0,
  garitas: 0,
  guardias: 0,
  zonas: 0,
  reglamentos: 0,
};

const activar = vi.fn();
const PASOS: PasoParaEmpezar[] = [
  {
    id: "torres",
    texto: "Crea las torres y sus departamentos",
    hecho: true,
    destino: { ruta: "AdministradorArquitectura", params: { pestana: "Torres" } },
  },
  {
    id: "propietarios",
    texto: "Asigna los propietarios",
    hecho: false,
    nota: "12 de 20 departamentos",
    destino: { ruta: "AdministradorArquitectura", params: { pestana: "Torres" } },
  },
  { id: "guardias", texto: "Invita a los guardias", hecho: false, destino: { ruta: "AdministradorSeguridad" } },
  { id: "avisos", texto: "Activa los avisos en este celular", hecho: false, accion: activar },
  { id: "garita", texto: "Tu garita asignada", hecho: false, nota: "Pídeselo a la administración" },
];

beforeEach(() => {
  navegar.mockClear();
  activar.mockClear();
});

const desplegar = (total: number) =>
  fireEvent.click(screen.getByRole("button", { name: `Ver los ${total} pasos` }));

describe("la lista para empezar", () => {
  it("plegada dice cuántos van y muestra solo el siguiente paso pendiente", () => {
    render(<ListaParaEmpezar titulo="Tu edificio, paso a paso" pasos={PASOS} carga={LISTA} />);
    expect(screen.getByText("Tu edificio, paso a paso")).toBeDefined();
    expect(screen.getByText("1 de 5 listos")).toBeDefined();
    expect(screen.getByRole("button", { name: "Asigna los propietarios, pendiente" })).toBeDefined();
    expect(screen.getByText("12 de 20 departamentos")).toBeDefined();
    // Ni el que ya está hecho ni los que vienen después.
    expect(screen.queryByRole("button", { name: /Crea las torres/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Invita a los guardias/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Ver los 5 pasos" })).toBeDefined();
  });

  it("«Ver los N pasos» despliega todos, hechos y pendientes, y «Ver menos» los pliega", () => {
    render(<ListaParaEmpezar titulo="T" pasos={PASOS} carga={LISTA} />);
    desplegar(5);
    expect(screen.getByRole("button", { name: "Crea las torres y sus departamentos, listo" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Asigna los propietarios, pendiente" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Invita a los guardias, pendiente" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Ver los 5 pasos" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Ver menos" }));
    expect(screen.queryByRole("button", { name: /Invita a los guardias/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Ver los 5 pasos" })).toBeDefined();
  });

  it("al tocar el paso va a su pantalla, con la pestaña", () => {
    render(<ListaParaEmpezar titulo="T" pasos={PASOS} carga={LISTA} />);
    fireEvent.click(screen.getByRole("button", { name: "Asigna los propietarios, pendiente" }));
    expect(navegar).toHaveBeenCalledWith("AdministradorArquitectura", { pestana: "Torres" });
    desplegar(5);
    fireEvent.click(screen.getByRole("button", { name: "Invita a los guardias, pendiente" }));
    expect(navegar).toHaveBeenCalledWith("AdministradorSeguridad", undefined);
  });

  it("una fila con acción la hace en el sitio, sin navegar", () => {
    render(<ListaParaEmpezar titulo="T" pasos={PASOS} carga={LISTA} />);
    desplegar(5);
    fireEvent.click(screen.getByRole("button", { name: "Activa los avisos en este celular, pendiente" }));
    expect(activar).toHaveBeenCalledTimes(1);
    expect(navegar).not.toHaveBeenCalled();
  });

  it("lo que hace la administración no es un botón", () => {
    render(<ListaParaEmpezar titulo="T" pasos={PASOS} carga={LISTA} />);
    desplegar(5);
    expect(screen.queryByRole("button", { name: /Tu garita/ })).toBeNull();
    expect(screen.getByText("Pídeselo a la administración")).toBeDefined();
  });

  it("sin grupos no pinta títulos de grupo, ni plegada ni desplegada", () => {
    render(<ListaParaEmpezar titulo="T" pasos={PASOS} carga={LISTA} />);
    expect(screen.queryByRole("heading")).toBeNull();
    desplegar(5);
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("la administración, plegada, no pinta grupos: solo el primer paso", () => {
    render(<ListaParaEmpezar titulo="T" pasos={pasosDelAdministrador(EDIFICIO_VACIO)} carga={LISTA} />);
    expect(screen.queryAllByRole("heading")).toEqual([]);
    expect(screen.getByRole("button", { name: "Completa los datos del condominio, pendiente" })).toBeDefined();
    expect(screen.queryByRole("button", { name: /Registra las garitas/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Ver los 8 pasos" })).toBeDefined();
  });

  it("la administración, desplegada, se pinta agrupada como Configuración y con Zonas comunes al final", () => {
    render(<ListaParaEmpezar titulo="Tu edificio, paso a paso" pasos={pasosDelAdministrador(EDIFICIO_VACIO)} carga={LISTA} />);
    desplegar(8);
    const titulos = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(titulos).toEqual(["ARQUITECTURA", "PERMISOS", "SEGURIDAD", "ZONAS COMUNES"]);
    // Cada fila bajo su título: lee el DOM en orden.
    const orden = [...document.querySelectorAll('[role="heading"], [role="button"]')].map(
      (n) => n.getAttribute("aria-label") ?? n.textContent,
    );
    expect(orden).toEqual([
      "ARQUITECTURA",
      "Completa los datos del condominio, pendiente",
      "Registra las garitas, pendiente",
      "Crea las torres y sus departamentos, pendiente",
      "Crea los niveles de estacionamiento, pendiente",
      "Asigna los propietarios, pendiente",
      "PERMISOS",
      "Sube el reglamento, pendiente",
      "SEGURIDAD",
      "Invita a los conserjes y guardias, pendiente",
      "ZONAS COMUNES",
      "Crea las zonas comunes, pendiente",
      "Ver menos",
    ]);
  });

  it("cualquier paso de Arquitectura entra a Arquitectura entera, en el primero que falta, y lo hecho sale en verde", () => {
    const datos = { ...EDIFICIO_VACIO, condominioCompleto: true, garitas: 1 };
    render(<ListaParaEmpezar titulo="T" pasos={pasosDelAdministrador(datos)} carga={LISTA} />);
    desplegar(8);
    expect(screen.getByRole("button", { name: "Completa los datos del condominio, listo" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Registra las garitas, listo" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Asigna los propietarios, pendiente" }));
    expect(navegar).toHaveBeenLastCalledWith("AdministradorArquitectura", { pestana: "Torres" });
    fireEvent.click(screen.getByRole("button", { name: "Registra las garitas, listo" }));
    expect(navegar).toHaveBeenLastCalledWith("AdministradorArquitectura", { pestana: "Torres" });
  });

  it("con todo hecho desaparece", () => {
    const todos = PASOS.map((p) => ({ ...p, hecho: true }));
    const { container } = render(<ListaParaEmpezar titulo="T" pasos={todos} carga={LISTA} />);
    expect(container.textContent).toBe("");
  });

  it("mientras carga no afirma nada pendiente", () => {
    render(<ListaParaEmpezar titulo="Tu edificio, paso a paso" pasos={PASOS} carga={{ cargando: true }} />);
    expect(screen.getByText("Tu edificio, paso a paso")).toBeDefined();
    expect(screen.queryByText(/listos/)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("si no se pudo cargar no sale", () => {
    const { container } = render(
      <ListaParaEmpezar titulo="T" pasos={PASOS} carga={{ cargando: false, fallo: true }} />,
    );
    expect(container.textContent).toBe("");
  });
});
