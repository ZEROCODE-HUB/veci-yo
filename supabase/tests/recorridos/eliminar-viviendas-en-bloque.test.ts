import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { entrarComo, salir, servicio, supabase } from "./cliente";
import {
  crearUnidad,
  eliminarTorre,
  eliminarUnidad,
  eliminarViviendas,
} from "@/features/administrador/services/arquitectura.repo";

/**
 * Recorrido: la administración elimina varios departamentos de una vez
 * (22/12/2026, FigJam #9 y #15; decisión de Mijael).
 *
 *   · el que nunca tuvo nada se borra de verdad y su número queda libre;
 *   · el que tuvo historia (aquí, un residente que ya se fue) se oculta;
 *   · el que tiene residentes ahora no se toca;
 *   · y nadie que no administre el edificio puede pedirlo, ni por la API.
 *
 * Se trae su propia torre con cuatro viviendas, con marca y sufijo, y la
 * borra al final por sus ids.
 */

const CONDOMINIO = "11111111-1111-1111-1111-111111111111";
const ADMIN = "admin@veciyo.test";
const VECINA = "vecino@veciyo.test";

const SUFIJO = String(Date.now()).slice(-6);
const MARCA = `[prueba] bloque ${SUFIJO}`;
const codigo = (letra: string) => `Z${SUFIJO}${letra}`;

let torreId = "";
const ids: Record<"limpia" | "conHistoria" | "habitada", string> = { limpia: "", conHistoria: "", habitada: "" };
const membresias: string[] = [];
let recreada = "";

beforeAll(async () => {
  const { data: ultima } = await servicio
    .from("torre")
    .select("numero")
    .eq("condominio_id", CONDOMINIO)
    .order("numero", { ascending: false })
    .limit(1);
  const { data: torre, error } = await servicio
    .from("torre")
    .insert({ condominio_id: CONDOMINIO, numero: (ultima?.[0]?.numero ?? 0) + 1, nombre: MARCA })
    .select("id")
    .single();
  expect(error).toBeNull();
  torreId = torre!.id;

  for (const [clave, letra] of [["limpia", "A"], ["conHistoria", "B"], ["habitada", "C"]] as const) {
    const { data, error: e } = await servicio
      .from("unidad")
      .insert({ condominio_id: CONDOMINIO, torre_id: torreId, codigo: codigo(letra), piso: 1 })
      .select("id")
      .single();
    expect(e).toBeNull();
    ids[clave] = data!.id;
  }
  for (const [unidad, activo] of [[ids.conHistoria, false], [ids.habitada, true]] as const) {
    const { data, error: e } = await servicio
      .from("membresia_unidad")
      .insert({ unidad_id: unidad, nombre: MARCA, rol: "residente", activo, puede_acceder: false })
      .select("id")
      .single();
    expect(e).toBeNull();
    membresias.push(data!.id);
  }
});

afterAll(async () => {
  await salir();
  for (const id of membresias) {
    const { error } = await servicio.from("membresia_unidad").delete().eq("id", id);
    expect(error).toBeNull();
  }
  for (const id of [...Object.values(ids), recreada].filter(Boolean)) {
    const { error } = await servicio.from("unidad").delete().eq("id", id);
    expect(error).toBeNull();
  }
  if (torreId) {
    const { error } = await servicio.from("torre").delete().eq("id", torreId);
    expect(error).toBeNull();
  }
});

describe("eliminar viviendas en bloque", () => {
  it("una vecina no puede, ni llamando a la base directamente", async () => {
    await entrarComo(VECINA);
    await expect(eliminarViviendas([ids.limpia])).rejects.toThrow(/permiso/i);
    const { data } = await servicio.from("unidad").select("id").eq("id", ids.limpia);
    expect(data).toHaveLength(1);
    await salir();
  });

  it("sin sesión tampoco", async () => {
    const { error } = await supabase.rpc("eliminar_viviendas", { p_unidades: [ids.limpia] });
    expect(error?.message ?? "").toMatch(/permission denied|permiso/i);
  });

  it("la administración: borra la limpia, oculta la de historia y no toca la habitada", async () => {
    await entrarComo(ADMIN);
    const r = await eliminarViviendas([ids.limpia, ids.conHistoria, ids.habitada]);
    expect(r).toEqual({ borradas: 1, ocultas: 1, conResidentes: [codigo("C")] });

    const { data } = await servicio
      .from("unidad")
      .select("id, deleted_at")
      .in("id", [ids.limpia, ids.conHistoria, ids.habitada]);
    const de = (id: string) => data!.find((u) => u.id === id);
    expect(de(ids.limpia)).toBeUndefined();
    expect(de(ids.conHistoria)?.deleted_at).not.toBeNull();
    expect(de(ids.habitada)?.deleted_at).toBeNull();
  });

  it("el número de la que se borró queda libre", async () => {
    recreada = await crearUnidad(CONDOMINIO, { torreId, codigo: codigo("A"), piso: 1 });
    expect(recreada).not.toBe(ids.limpia);
  });

  it("de a una, la habitada dice por qué no", async () => {
    await expect(eliminarUnidad(ids.habitada)).rejects.toThrow(/residentes/i);
  });

  it("la torre con viviendas no se elimina; vaciada, sí", async () => {
    await expect(eliminarTorre(torreId)).rejects.toThrow(/vivienda/i);

    const { error } = await servicio.from("membresia_unidad").update({ activo: false }).eq("id", membresias[1]);
    expect(error).toBeNull();
    const r = await eliminarViviendas([ids.habitada, recreada]);
    expect(r).toEqual({ borradas: 1, ocultas: 1, conResidentes: [] });
    recreada = "";

    await eliminarTorre(torreId);
    const { data } = await servicio.from("torre").select("deleted_at").eq("id", torreId).single();
    expect(data!.deleted_at).not.toBeNull();
    await salir();
  });
});
