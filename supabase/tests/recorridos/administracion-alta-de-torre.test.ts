import { obtenerParametrosPublicos } from "@/shared/services/parametros.repo";
import { parametroNumero } from "@/shared/services/parametros";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { entrarComo, salir, servicio, supabase } from "./cliente";
import {
  crearTorre,
  obtenerArquitectura,
} from "@/features/administrador/services/arquitectura.repo";

/** El tope de la torre es un parámetro de la base: se lee de ahí, como hace la pantalla. */
async function reglasDeTorre() {
  const p = await obtenerParametrosPublicos(CONDOMINIO);
  return { viviendasMaximo: parametroNumero(p, "torre_viviendas_maximo") };
}

/**
 * Recorrido: dar de alta una torre crea lo que el formulario promete.
 *
 * Hasta el 02/10/2026 el alta pedía cosas que no producían nada --el rango de
 * numeración con su vista previa, las cocheras de visita-- y la pantalla de
 * Torres decía diez cocheras donde la portería solo podía asignar una (R-35).
 *
 * Desde el 16/11/2026 el alta pide «del piso X al Y, N por piso» con números
 * o letras. El cliente: «pone 3 departamentos del piso 5 al 7, ah entonces se
 * van a crear 9».
 *
 * Desde el 10/12/2026 el piso 0 (mezanine) se puede, y el alta marca con qué
 * garitas y niveles se enlaza la torre. Los estacionamientos ya no se piden ahí:
 * se crean desde su torre y se cuentan solos.
 *
 * Se llama a la función del repositorio de la aplicación, no a HTTP crudo, que
 * es donde vivía la mitad de los defectos de este proyecto.
 */
const CONDOMINIO = "11111111-1111-1111-1111-111111111111";
const ADMIN = "admin@veciyo.test";
const NOMBRE = "[prueba] Torre que se construye";
// Una nomenclatura irrepetible: (condominio, nomenclatura) es único.
const NOM = `Z${String(Date.now()).slice(-4)}`;
const GARITA = "[prueba] torre garita";
// Pisos altos y con letra: ningún departamento del edificio de pruebas se llama así.
const PISOS = { desde: 90, hasta: 92, porPiso: 3, numeracion: "letra" as const };

let torreId = "";
let garitaId = "";
let nivelId = "";

/** Lo de esta prueba, por su torre y su marca: nunca por atributos sueltos. */
async function limpiar() {
  const { data: torres } = await servicio
    .from("torre")
    .select("id")
    .eq("condominio_id", CONDOMINIO)
    .like("nombre", `${NOMBRE}%`);
  for (const t of torres ?? []) {
    const e = await servicio.from("estacionamiento").delete().eq("torre_id", t.id);
    expect(e.error).toBeNull();
    const u = await servicio.from("unidad").delete().eq("torre_id", t.id);
    expect(u.error).toBeNull();
    const r = await servicio.from("torre").delete().eq("id", t.id);
    expect(r.error).toBeNull();
  }
  const n = await servicio
    .from("nivel_estacionamiento")
    .delete()
    .eq("condominio_id", CONDOMINIO)
    .like("nombre", "[prueba] torre nivel%");
  expect(n.error).toBeNull();
  const g = await servicio.from("porteria").delete().eq("condominio_id", CONDOMINIO).eq("nombre", GARITA);
  expect(g.error).toBeNull();
}

beforeAll(async () => {
  await limpiar();
  const garita = await servicio
    .from("porteria")
    .insert({ condominio_id: CONDOMINIO, nombre: GARITA, tipo: "entrada_principal" })
    .select("id")
    .single();
  expect(garita.error).toBeNull();
  garitaId = garita.data!.id;
  const nivel = await servicio
    .from("nivel_estacionamiento")
    .insert({ condominio_id: CONDOMINIO, nombre: "[prueba] torre nivel", nomenclatura: NOM })
    .select("id")
    .single();
  expect(nivel.error).toBeNull();
  nivelId = nivel.data!.id;
  await entrarComo(ADMIN);
});

afterAll(async () => {
  await salir();
  await limpiar();
  const { data } = await servicio.from("torre").select("id").like("nombre", `${NOMBRE}%`);
  expect(data ?? []).toHaveLength(0);
});

describe("dar de alta una torre con sus pisos y sus enlaces", () => {
  it("crea la torre con sus garitas y sus niveles", async () => {
    await crearTorre(CONDOMINIO, { nombre: NOMBRE }, await reglasDeTorre(), {
      departamentos: PISOS,
      garitaIds: [garitaId],
      nivelIds: [nivelId],
    });

    const { data } = await supabase
      .from("torre")
      .select("id, cocheras_privadas, cocheras_visitas, nomenclatura_desde, nomenclatura_hasta")
      .eq("nombre", NOMBRE)
      .single();

    expect(data).toBeTruthy();
    torreId = data!.id;
    expect([data!.nomenclatura_desde, data!.nomenclatura_hasta]).toEqual(["90A", "92C"]);
    // Las cifras de antes ya no se escriben: la tarjeta cuenta lo creado.
    expect([data!.cocheras_privadas, data!.cocheras_visitas]).toEqual([0, 0]);
  });

  it("y los nueve departamentos, cada uno con su piso escrito", async () => {
    const { data } = await supabase
      .from("unidad")
      .select("codigo, piso")
      .eq("torre_id", torreId)
      .order("codigo");

    expect((data ?? []).map((u) => u.codigo)).toEqual([
      "90A", "90B", "90C", "91A", "91B", "91C", "92A", "92B", "92C",
    ]);
    // Con letras no hay división que valga: el piso viene del formulario.
    expect(data!.find((u) => u.codigo === "91B")?.piso).toBe(91);
  });

  it("y los enlaces: la garita atiende la torre y el nivel la usa, vistos desde la arquitectura", async () => {
    const arquitectura = await obtenerArquitectura(CONDOMINIO);
    const torre = arquitectura.torres.find((t) => t.uuid === torreId);
    expect(torre?.garitaIds).toEqual([garitaId]);
    expect(torre?.nivelIds).toEqual([nivelId]);
    expect(arquitectura.porterias.find((p) => p.uuid === garitaId)?.torreIds).toEqual([torreId]);
    expect(arquitectura.niveles.find((n) => n.uuid === nivelId)?.torreIds).toEqual([torreId]);
  });

  it("el piso 0 (mezanine) se crea como 0A, 0B y se guarda como 0, no como 1", async () => {
    await crearTorre(CONDOMINIO, { nombre: `${NOMBRE} mezanine` }, await reglasDeTorre(), {
      departamentos: { desde: 0, hasta: 0, porPiso: 2, numeracion: "letra" },
    });
    const { data: torre } = await supabase.from("torre").select("id").eq("nombre", `${NOMBRE} mezanine`).single();
    const { data } = await supabase.from("unidad").select("codigo, piso").eq("torre_id", torre!.id).order("codigo");
    expect(data).toEqual([
      { codigo: "0A", piso: 0 },
      { codigo: "0B", piso: 0 },
    ]);
  });
});

describe("lo que no se genera", () => {
  it("un piso negativo se rechaza: los sótanos son niveles, no pisos con departamentos", async () => {
    await expect(
      crearTorre(CONDOMINIO, { nombre: `${NOMBRE} negativa` }, await reglasDeTorre(), {
        departamentos: { desde: -1, hasta: 2, porPiso: 2, numeracion: "numero" },
      }),
    ).rejects.toThrow(/desde el 0/);
    const { data: torres } = await servicio.from("torre").select("id").eq("nombre", `${NOMBRE} negativa`);
    expect(torres ?? []).toHaveLength(0);
  });

  it("pisos al revés se rechazan diciendo por qué, y no dejan la torre a medias", async () => {
    await expect(
      crearTorre(CONDOMINIO, { nombre: `${NOMBRE} al revés` }, await reglasDeTorre(), {
        departamentos: { desde: 7, hasta: 5, porPiso: 3, numeracion: "numero" },
      }),
    ).rejects.toThrow(/no puede ser menor/);

    const { data: torres } = await servicio
      .from("torre")
      .select("id")
      .eq("nombre", `${NOMBRE} al revés`);
    expect(torres ?? []).toHaveLength(0);
  });

  it("departamentos que ya existen tampoco: no se crea nada", async () => {
    await expect(
      crearTorre(CONDOMINIO, { nombre: `${NOMBRE} repetida` }, await reglasDeTorre(), {
        departamentos: PISOS,
      }),
    ).rejects.toThrow(/Ya hay viviendas con esos números/);

    const { data: torres } = await servicio
      .from("torre")
      .select("id")
      .eq("nombre", `${NOMBRE} repetida`);
    expect(torres ?? []).toHaveLength(0);
  });
});
