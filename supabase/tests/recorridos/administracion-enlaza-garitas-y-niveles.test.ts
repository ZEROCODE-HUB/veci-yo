import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { entrarComo, salir, servicio, supabase } from "./cliente";
import {
  actualizarNivel,
  actualizarPorteria,
  actualizarTorre,
  actualizarUnidad,
  crearEstacionamiento,
  crearNiveles,
  crearPorteria,
  crearUnidad,
  obtenerArquitectura,
} from "@/features/administrador/services/arquitectura.repo";

/**
 * Garitas y niveles enlazados a las torres (10/12/2026). El cliente: el orden
 * guiado es garitas, sótanos y torres; una garita atiende varias torres, una
 * torre tiene varias garitas, y un sótano lo pueden compartir varias torres.
 *
 * Se llama a las funciones del repositorio de la aplicación --las mismas que
 * usan las pantallas--, con la sesión de la administradora, y se comprueba lo
 * que queda escrito en la base y lo que la arquitectura devuelve.
 *
 * Todo lo que se crea lleva la marca y se retira por su id.
 */
const CONDOMINIO = "11111111-1111-1111-1111-111111111111";
const ADMIN = "admin@veciyo.test";
const VECINA = "vecino@veciyo.test";
const MARCA = "[prueba] enlaces";
const NOM = `W${String(Date.now()).slice(-4)}`;

const ids = { torreA: "", torreB: "", garita: "", nivel: "", unidad: "" };

async function limpiar() {
  const torres = (await servicio.from("torre").select("id").eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`)).data ?? [];
  const torreIds = torres.map((t) => t.id);
  expect((await servicio.from("estacionamiento").delete().eq("condominio_id", CONDOMINIO).like("codigo", "tx-enlaces-%")).error).toBeNull();
  if (torreIds.length) {
    expect((await servicio.from("unidad").delete().in("torre_id", torreIds)).error).toBeNull();
    expect((await servicio.from("torre").delete().in("id", torreIds)).error).toBeNull();
  }
  expect((await servicio.from("porteria").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`)).error).toBeNull();
  expect((await servicio.from("nivel_estacionamiento").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`)).error).toBeNull();
}

async function enlacesDeGarita(porteriaId: string) {
  const { data, error } = await servicio.from("torre_porteria").select("torre_id").eq("porteria_id", porteriaId);
  expect(error).toBeNull();
  return (data ?? []).map((e) => e.torre_id).sort();
}

async function enlacesDeNivel(nivelId: string) {
  const { data, error } = await servicio.from("nivel_torre").select("torre_id").eq("nivel_id", nivelId);
  expect(error).toBeNull();
  return (data ?? []).map((e) => e.torre_id).sort();
}

beforeAll(async () => {
  await limpiar();
  const { data: ultimas } = await servicio.from("torre").select("numero").eq("condominio_id", CONDOMINIO).order("numero", { ascending: false }).limit(1);
  const base = (ultimas?.[0]?.numero ?? 0) + 1;
  const a = await servicio.from("torre").insert({ condominio_id: CONDOMINIO, numero: base, nombre: `${MARCA} A` }).select("id").single();
  const b = await servicio.from("torre").insert({ condominio_id: CONDOMINIO, numero: base + 1, nombre: `${MARCA} B` }).select("id").single();
  expect(a.error).toBeNull();
  expect(b.error).toBeNull();
  ids.torreA = a.data!.id;
  ids.torreB = b.data!.id;
  await entrarComo(ADMIN);
});

afterAll(async () => {
  await salir();
  await limpiar();
  const { data } = await servicio.from("torre").select("id").like("nombre", `${MARCA}%`);
  expect(data ?? []).toHaveLength(0);
});

describe("una garita atiende varias torres", () => {
  it("se crea con sus torres y la arquitectura las devuelve", async () => {
    await crearPorteria(CONDOMINIO, {
      nombre: `${MARCA} garita`,
      tipo: "acceso_vehicular",
      torreIds: [ids.torreA, ids.torreB],
    });
    const arquitectura = await obtenerArquitectura(CONDOMINIO);
    const garita = arquitectura.porterias.find((p) => p.nombre === `${MARCA} garita`);
    expect(garita).toBeTruthy();
    ids.garita = garita!.uuid ?? "";
    expect([...(garita!.torreIds ?? [])].sort()).toEqual([ids.torreA, ids.torreB].sort());
    // Y desde la torre se ve la garita: el mismo enlace, visto del otro lado.
    expect(arquitectura.torres.find((t) => t.uuid === ids.torreA)?.garitaIds).toEqual([ids.garita]);
    expect(arquitectura.torres.find((t) => t.uuid === ids.torreB)?.garitaIds).toEqual([ids.garita]);
  });

  it("no se escribe la columna vieja: la leen las apps ya instaladas, pero manda el enlace", async () => {
    const { data } = await servicio.from("porteria").select("torre_id").eq("id", ids.garita).single();
    expect(data?.torre_id).toBeNull();
  });

  it("al editar, quitar una torre la suelta y las demás se quedan", async () => {
    await actualizarPorteria(ids.garita, { torreIds: [ids.torreB] });
    expect(await enlacesDeGarita(ids.garita)).toEqual([ids.torreB]);
  });

  it("editar otra cosa de la garita no toca sus torres", async () => {
    await actualizarPorteria(ids.garita, { ubicacion: "Portón norte" });
    expect(await enlacesDeGarita(ids.garita)).toEqual([ids.torreB]);
  });

  it("y desde la torre se enlaza la garita sin tocar las otras torres de esa garita", async () => {
    await actualizarTorre(ids.torreA, { nombre: `${MARCA} A` }, { garitaIds: [ids.garita] });
    expect(await enlacesDeGarita(ids.garita)).toEqual([ids.torreA, ids.torreB].sort());
    await actualizarTorre(ids.torreA, { nombre: `${MARCA} A` }, { garitaIds: [] });
    expect(await enlacesDeGarita(ids.garita)).toEqual([ids.torreB]);
  });
});

describe("un sótano lo comparten varias torres", () => {
  it("se crea con sus torres, y se corrige desde el sótano o desde la torre", async () => {
    await crearNiveles(CONDOMINIO, [
      { nombre: `${MARCA} nivel`, nomenclatura: NOM, torreIds: [ids.torreA, ids.torreB] },
    ]);
    const arquitectura = await obtenerArquitectura(CONDOMINIO);
    const nivel = arquitectura.niveles.find((n) => n.nomenclatura === NOM);
    expect(nivel).toBeTruthy();
    ids.nivel = nivel!.uuid;
    expect([...nivel!.torreIds].sort()).toEqual([ids.torreA, ids.torreB].sort());

    await actualizarNivel(ids.nivel, { nombre: `${MARCA} nivel`, nomenclatura: NOM, torreIds: [ids.torreA] });
    expect(await enlacesDeNivel(ids.nivel)).toEqual([ids.torreA]);

    await actualizarTorre(ids.torreB, { nombre: `${MARCA} B` }, { nivelIds: [ids.nivel] });
    expect(await enlacesDeNivel(ids.nivel)).toEqual([ids.torreA, ids.torreB].sort());
  });

  it("un cupo de una torre no entra en un nivel que esa torre no usa", async () => {
    await actualizarNivel(ids.nivel, { nombre: `${MARCA} nivel`, nomenclatura: NOM, torreIds: [ids.torreA] });
    await expect(
      crearEstacionamiento(CONDOMINIO, {
        codigo: "tx-enlaces-B",
        tipo: "visitante",
        torreId: ids.torreB,
        nivelId: ids.nivel,
      }),
    ).rejects.toMatchObject({ code: "23514" });
    // Control positivo: la torre que sí lo usa lo crea.
    await crearEstacionamiento(CONDOMINIO, {
      codigo: "tx-enlaces-A",
      tipo: "visitante",
      torreId: ids.torreA,
      nivelId: ids.nivel,
    });
    const { data } = await servicio.from("estacionamiento").select("id").eq("codigo", "tx-enlaces-A");
    expect(data).toHaveLength(1);
  });
});

describe("el piso 0 es el mezanine", () => {
  it("un departamento en el piso 0 se queda en el 0, creándolo y editándolo", async () => {
    ids.unidad = await crearUnidad(CONDOMINIO, { torreId: ids.torreA, codigo: "ZE000", piso: 0 });
    let { data } = await servicio.from("unidad").select("piso").eq("id", ids.unidad).single();
    expect(data?.piso).toBe(0);
    await actualizarUnidad(ids.unidad, { piso: 1 });
    await actualizarUnidad(ids.unidad, { piso: 0 });
    ({ data } = await servicio.from("unidad").select("piso").eq("id", ids.unidad).single());
    expect(data?.piso).toBe(0);
  });

  it("un piso negativo lo rechaza la base, no solo la pantalla", async () => {
    await expect(
      crearUnidad(CONDOMINIO, { torreId: ids.torreA, codigo: "ZE-1", piso: -1 }),
    ).rejects.toMatchObject({ code: "23514" });
  });
});

describe("las apps ya instaladas siguen funcionando", () => {
  it("una garita creada con la columna vieja deja su enlace en la tabla nueva", async () => {
    const { data, error } = await supabase
      .from("porteria")
      .insert({ condominio_id: CONDOMINIO, nombre: `${MARCA} vieja`, tipo: "garita_torre", torre_id: ids.torreA })
      .select("id")
      .single();
    expect(error).toBeNull();
    expect(await enlacesDeGarita(data!.id)).toEqual([ids.torreA]);
  });
});

describe("quién escribe los enlaces", () => {
  it("la vecina los lee (control) pero no los escribe", async () => {
    await entrarComo(VECINA);
    const { data } = await supabase.from("torre_porteria").select("id").eq("porteria_id", ids.garita);
    expect((data ?? []).length).toBeGreaterThan(0);

    const intento = await supabase
      .from("torre_porteria")
      .insert({ condominio_id: CONDOMINIO, torre_id: ids.torreA, porteria_id: ids.garita });
    expect(intento.error?.code).toBe("42501");
    const nivel = await supabase
      .from("nivel_torre")
      .insert({ condominio_id: CONDOMINIO, torre_id: ids.torreB, nivel_id: ids.nivel });
    expect(nivel.error?.code).toBe("42501");
    await entrarComo(ADMIN);
  });
});
