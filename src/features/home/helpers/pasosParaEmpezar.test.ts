import { describe, expect, it, vi } from "vitest";
import { CONFIG_ADMIN_OPCIONES } from "./seccionesDeConfiguracion";
import {
  agruparPasos,
  cuentaDePasos,
  sinLosDescartados,
  pasosDelAdministrador,
  pasosDelGuardia,
  pasosDelPropietario,
  type DatosDelAdministrador,
  type DatosDelPropietario,
} from "./pasosParaEmpezar";

/** «Tu edificio, paso a paso» (16/11/2026): qué pasos hay y cuáles están hechos. */

const EDIFICIO_VACIO: DatosDelAdministrador = {
  torres: 0,
  viviendas: 0,
  viviendasConPropietario: 0,
  estacionamientos: 0,
  garitas: 0,
  cuadra: false,
  guardias: 0,
  zonas: 0,
  reglamentos: 0,
};

const EDIFICIO_LISTO: DatosDelAdministrador = {
  torres: 2,
  viviendas: 20,
  viviendasConPropietario: 20,
  estacionamientos: 30,
  garitas: 1,
  cuadra: true,
  guardias: 3,
  zonas: 4,
  reglamentos: 1,
};

const hechos = (pasos: { id: string; hecho: boolean }[]) =>
  pasos.filter((p) => p.hecho).map((p) => p.id);

describe("la administración", () => {
  it("un edificio recién creado tiene los siete pasos pendientes", () => {
    const pasos = pasosDelAdministrador(EDIFICIO_VACIO);
    expect(pasos.map((p) => p.id)).toEqual([
      // En el orden de Configuración (10/12/2026): Arquitectura, Zonas comunes, Permisos, Seguridad.
      "garitas",
      "niveles",
      "torres",
      "cuadra",
      "propietarios",
      "zonas",
      "reglamento",
      "guardias",
    ]);
    expect(hechos(pasos)).toEqual([]);
    expect(cuentaDePasos(pasos)).toEqual({ hechos: 0, total: 8, completa: false });
  });

  it("se agrupan por las secciones de Configuración, con su mismo título y en su mismo orden", () => {
    const tramos = agruparPasos(pasosDelAdministrador(EDIFICIO_VACIO));
    expect(tramos.map((t) => [t.grupo?.id, t.pasos.map((p) => p.id)])).toEqual([
      ["arquitectura", ["garitas", "niveles", "torres", "cuadra", "propietarios"]],
      ["zonas", ["zonas"]],
      ["permisos", ["reglamento"]],
      ["seguridad", ["guardias"]],
    ]);
    // Cada grupo es una opción del menú: su título, y sus filas llevan a su pantalla.
    for (const tramo of tramos) {
      const opcion = CONFIG_ADMIN_OPCIONES.find((o) => o.key === tramo.grupo?.id);
      expect(opcion?.label).toBe(tramo.grupo?.titulo);
      expect(tramo.pasos.every((p) => p.destino?.ruta === opcion?.screen)).toBe(true);
    }
    // Y siguen el orden del menú.
    const ordenDelMenu = CONFIG_ADMIN_OPCIONES.map((o) => o.key);
    const posiciones = tramos.map((t) => ordenDelMenu.indexOf(t.grupo?.id ?? ""));
    expect(posiciones).toEqual([...posiciones].sort((a, b) => a - b));
  });

  it("con todo dado de alta la lista está completa", () => {
    expect(cuentaDePasos(pasosDelAdministrador(EDIFICIO_LISTO)).completa).toBe(true);
  });

  it("«Revisa que todo cuadre» solo está hecho con torres y todo en verde", () => {
    const cuadra = (d: DatosDelAdministrador) =>
      pasosDelAdministrador(d).find((p) => p.id === "cuadra")?.hecho;
    expect(cuadra(EDIFICIO_LISTO)).toBe(true);
    expect(cuadra({ ...EDIFICIO_LISTO, cuadra: false })).toBe(false);
    // Un edificio vacío está en verde (no hay nada suelto) pero no está hecho.
    expect(cuadra({ ...EDIFICIO_VACIO, cuadra: true })).toBe(false);
  });

  it("una torre sin departamentos no cuenta como hecha", () => {
    const pasos = pasosDelAdministrador({ ...EDIFICIO_VACIO, torres: 1 });
    expect(pasos.find((p) => p.id === "torres")?.hecho).toBe(false);
  });

  it("los propietarios están hechos solo cuando todas las viviendas tienen uno, y lo dice", () => {
    const a_medias =pasosDelAdministrador({ ...EDIFICIO_LISTO, viviendasConPropietario: 12 });
    const paso = a_medias.find((p) => p.id === "propietarios");
    expect(paso?.hecho).toBe(false);
    expect(paso?.nota).toBe("12 de 20 departamentos");
  });

  it("sin viviendas no se dan por asignados los propietarios", () => {
    const paso = pasosDelAdministrador(EDIFICIO_VACIO).find((p) => p.id === "propietarios");
    expect(paso?.hecho).toBe(false);
    expect(paso?.nota).toBeUndefined();
  });

  it("cada paso lleva a la pantalla y pestaña donde se hace", () => {
    const destinos = Object.fromEntries(
      pasosDelAdministrador(EDIFICIO_VACIO).map((p) => [p.id, p.destino]),
    );
    expect(destinos.torres).toEqual({ ruta: "AdministradorArquitectura", params: { pestana: "Torres" } });
    expect(destinos.niveles).toEqual({ ruta: "AdministradorArquitectura", params: { pestana: "Niveles" } });
    expect(destinos.garitas).toEqual({ ruta: "AdministradorArquitectura", params: { pestana: "Garitas" } });
    expect(destinos.cuadra).toEqual({
      ruta: "AdministradorArquitectura",
      params: { pestana: "¿Cuadra todo?" },
    });
    expect(destinos.guardias).toEqual({ ruta: "AdministradorSeguridad" });
    expect(destinos.zonas).toEqual({ ruta: "GestionZonas" });
    expect(destinos.reglamento).toEqual({ ruta: "AdministradorPermisos" });
  });
});

describe("agrupar pasos", () => {
  const paso = (id: string, grupo?: string) => ({
    id,
    texto: id,
    hecho: false,
    grupo: grupo ? { id: grupo, titulo: grupo.toUpperCase() } : undefined,
  });

  it("junta los consecutivos del mismo grupo sin reordenar", () => {
    const tramos = agruparPasos([paso("a", "x"), paso("b", "x"), paso("c", "y"), paso("d", "x")]);
    expect(tramos.map((t) => t.pasos.map((p) => p.id))).toEqual([["a", "b"], ["c"], ["d"]]);
  });

  it("una lista sin grupos es un solo tramo suelto", () => {
    const tramos = agruparPasos([paso("a"), paso("b")]);
    expect(tramos).toHaveLength(1);
    expect(tramos[0].grupo).toBeUndefined();
  });

  it("si se descartan todos los pasos de un grupo, su título desaparece", () => {
    const pasos = sinLosDescartados(pasosDelAdministrador(EDIFICIO_VACIO), ["zonas"]);
    expect(agruparPasos(pasos).map((t) => t.grupo?.id)).toEqual(["arquitectura", "permisos", "seguridad"]);
  });

  it("el propietario y el guardia no llevan grupos", () => {
    const avisos = { disponible: true, permiso: false, activar: () => {} };
    const delGuardia = pasosDelGuardia({ garita: "", turnos: 0, avisos });
    expect(delGuardia.every((p) => p.grupo === undefined)).toBe(true);
  });
});

describe("el propietario", () => {
  const activar = vi.fn();
  const BASE: DatosDelPropietario = {
    tieneVivienda: true,
    enAlquiler: false,
    hayQuienViva: false,
    cocheras: 1,
    vehiculos: 0,
    avisos: { disponible: true, permiso: false, activar },
  };

  it("quién vive, vehículos y avisos (el teléfono ya lo pide el registro)", () => {
    expect(pasosDelPropietario(BASE).map((p) => p.id)).toEqual([
      "residentes",
      "vehiculos",
      "avisos",
    ]);
  });

  it("sin estacionamiento no se le piden vehículos", () => {
    expect(pasosDelPropietario({ ...BASE, cocheras: 0 }).map((p) => p.id)).not.toContain("vehiculos");
  });

  it("en una vivienda que se alquila no se pregunta quién vive", () => {
    expect(pasosDelPropietario({ ...BASE, enAlquiler: true }).map((p) => p.id)).not.toContain("residentes");
  });

  it("en la web, donde no hay avisos, no se piden", () => {
    const pasos = pasosDelPropietario({ ...BASE, avisos: { disponible: false, permiso: false, activar } });
    expect(pasos.map((p) => p.id)).not.toContain("avisos");
  });

  it("los avisos se activan desde la fila, y ya activados la fila no hace nada", () => {
    expect(pasosDelPropietario(BASE).find((p) => p.id === "avisos")?.accion).toBe(activar);
    const activados = pasosDelPropietario({ ...BASE, avisos: { disponible: true, permiso: true, activar } });
    const paso = activados.find((p) => p.id === "avisos");
    expect(paso?.hecho).toBe(true);
    expect(paso?.accion).toBeUndefined();
  });
});

describe("el guardia", () => {
  const avisos = { disponible: false, permiso: false, activar: () => {} };

  it("sin garita ni turno, le dice que se lo pida a la administración y no lleva a ninguna parte", () => {
    const pasos = pasosDelGuardia({ garita: "", turnos: 0, avisos });
    for (const id of ["garita", "turno"]) {
      const paso = pasos.find((p) => p.id === id);
      expect(paso?.hecho).toBe(false);
      expect(paso?.nota).toBe("Pídeselo a la administración");
      expect(paso?.destino).toBeUndefined();
      expect(paso?.accion).toBeUndefined();
    }
  });

  it("con garita, la nombra", () => {
    const paso = pasosDelGuardia({ garita: "Garita principal", turnos: 2, avisos })[0];
    expect(paso.texto).toBe("Tu garita: Garita principal");
    expect(paso.hecho).toBe(true);
  });
});

describe("la tarjeta de todos los de la vivienda (18/11/2026)", () => {
  const activar = () => {};
  const BASE = {
    tieneVivienda: true,
    enAlquiler: false,
    hayQuienViva: false,
    cocheras: 1,
    vehiculos: 0,
    avisos: { disponible: true, permiso: false, activar },
    tieneContacto: false,
  };

  it("el propietario o el inquilino líder: grupo familiar, contacto, placas y avisos", () => {
    expect(pasosDelPropietario({ ...BASE, gestiona: true }).map((p) => p.id)).toEqual([
      "residentes",
      "contacto",
      "vehiculos",
      "avisos",
    ]);
  });

  it("el residente o el anfitrión: sus placas y los avisos", () => {
    expect(pasosDelPropietario({ ...BASE, gestiona: false }).map((p) => p.id)).toEqual(["vehiculos", "avisos"]);
  });

  it("lo que se quitó no sale, y con «tarjeta» no sale nada", () => {
    const pasos = pasosDelPropietario({ ...BASE, gestiona: true });
    expect(sinLosDescartados(pasos, ["contacto"]).map((p) => p.id)).toEqual(["residentes", "vehiculos", "avisos"]);
    expect(sinLosDescartados(pasos, ["tarjeta"])).toEqual([]);
  });
});
