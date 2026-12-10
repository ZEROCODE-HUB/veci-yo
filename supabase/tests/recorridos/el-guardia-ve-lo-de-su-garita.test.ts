import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { entrarComo, salir, servicio, supabase } from "./cliente";

/**
 * El guardia ve solo lo de su garita (10/12/2026). Respuesta del cliente: cada
 * guardia ve las visitas, los paquetes y los chats de seguridad de las torres
 * que atiende su garita, y solo asigna los cupos de visita de ellas.
 *
 * El edificio de pruebas se queda como estaba: las torres, viviendas, garitas,
 * visitas, paquetes y cupos de aquí se crean con una marca y se retiran por su
 * id; y a la cuenta del guardia se le devuelve su fila entera, cruda, no por el
 * código que se comprueba.
 *
 * Cada caso negativo lleva al lado su control positivo: «no ve la torre B» no
 * dice nada si tampoco ve la A.
 */
const CONDOMINIO = "11111111-1111-1111-1111-111111111111";
const GUARDIA = "guardia@veciyo.test";
const ADMIN = "admin@veciyo.test";
const MARCA = "[prueba] garita";

let hoy = "";
let guardiaId = "";
let membresia: { id: string; porteria_id: string | null; permisos: unknown } | null = null;

const ids = {
  torreA: "",
  torreB: "",
  unidadA: "",
  unidadB: "",
  garitaA: "",
  garitaB: "",
  garitaVacia: "",
  visitaA: "",
  visitaB: "",
  paqueteA: "",
  paqueteB: "",
  chatA: "",
  chatB: "",
  cupoA: "",
  cupoB: "",
  cupoLibre: "",
};

/** Lo que de verdad hay creado por esta prueba, por su marca. Nunca por atributos sueltos. */
async function limpiar() {
  const visitas = (await servicio.from("visita").select("id").eq("anotaciones_ingreso", MARCA)).data ?? [];
  const visitaIds = visitas.map((v) => v.id);
  if (visitaIds.length) {
    expect((await servicio.from("asignacion_estacionamiento").delete().in("visita_id", visitaIds)).error).toBeNull();
    expect((await servicio.from("invitado").delete().in("visita_id", visitaIds)).error).toBeNull();
    expect((await servicio.from("visita").delete().in("id", visitaIds)).error).toBeNull();
  }
  expect((await servicio.from("correspondencia").delete().eq("empresa", MARCA)).error).toBeNull();
  const chats = (await servicio.from("conversacion").select("id").eq("nombre", MARCA)).data ?? [];
  if (chats.length) {
    expect((await servicio.from("conversacion").delete().in("id", chats.map((c) => c.id))).error).toBeNull();
  }
  expect((await servicio.from("estacionamiento").delete().like("codigo", "tx-garita-%").eq("condominio_id", CONDOMINIO)).error).toBeNull();
  const torres = (await servicio.from("torre").select("id").eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`)).data ?? [];
  const torreIds = torres.map((t) => t.id);
  if (torreIds.length) {
    expect((await servicio.from("unidad").delete().in("torre_id", torreIds)).error).toBeNull();
    expect((await servicio.from("torre").delete().in("id", torreIds)).error).toBeNull();
  }
  expect((await servicio.from("porteria").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`)).error).toBeNull();
}

async function insertar<T extends { id: string }>(tabla: string, fila: Record<string, unknown>): Promise<T> {
  const { data, error } = await servicio.from(tabla).insert(fila).select("id").single();
  expect(error).toBeNull();
  return data as unknown as T;
}

/** A qué garita pertenece el guardia, escrito directo en la fila (la base decide lo demás). */
async function ponerGarita(porteriaId: string | null) {
  const { error } = await servicio.from("membresia_condominio").update({ porteria_id: porteriaId }).eq("id", membresia!.id);
  expect(error).toBeNull();
}

/** Cuáles de estas visitas ve la sesión que está abierta. */
async function visitasQueVe(lista: string[]) {
  const { data, error } = await supabase.from("visita").select("id").in("id", lista);
  expect(error).toBeNull();
  return (data ?? []).map((v) => v.id);
}

beforeAll(async () => {
  await limpiar();
  const { data: hoyEdificio, error } = await servicio.rpc("hoy_en_el_edificio", { p_condominio_id: CONDOMINIO });
  if (error) throw new Error(error.message);
  hoy = String(hoyEdificio);

  await entrarComo(GUARDIA);
  guardiaId = (await supabase.auth.getUser()).data.user!.id;
  const { data: fila, error: errorFila } = await servicio
    .from("membresia_condominio")
    .select("id, porteria_id, permisos")
    .eq("condominio_id", CONDOMINIO)
    .eq("usuario_id", guardiaId)
    .eq("rol", "guardia")
    .single();
  expect(errorFila).toBeNull();
  membresia = fila;
  // El chat de seguridad solo lo lee el guardia que lo tiene encendido.
  const { error: errorPermisos } = await servicio
    .from("membresia_condominio")
    .update({ permisos: { ...((fila!.permisos as object) ?? {}), chat: true } })
    .eq("id", fila!.id);
  expect(errorPermisos).toBeNull();

  const { data: ultimas } = await servicio.from("torre").select("numero").eq("condominio_id", CONDOMINIO).order("numero", { ascending: false }).limit(1);
  const base = (ultimas?.[0]?.numero ?? 0) + 1;
  ids.torreA = (await insertar("torre", { condominio_id: CONDOMINIO, numero: base, nombre: `${MARCA} A` })).id;
  ids.torreB = (await insertar("torre", { condominio_id: CONDOMINIO, numero: base + 1, nombre: `${MARCA} B` })).id;
  ids.unidadA = (await insertar("unidad", { condominio_id: CONDOMINIO, torre_id: ids.torreA, codigo: "ZGA1", piso: 0 })).id;
  ids.unidadB = (await insertar("unidad", { condominio_id: CONDOMINIO, torre_id: ids.torreB, codigo: "ZGB1", piso: 1 })).id;

  ids.garitaA = (await insertar("porteria", { condominio_id: CONDOMINIO, nombre: `${MARCA} A`, tipo: "entrada_principal" })).id;
  ids.garitaB = (await insertar("porteria", { condominio_id: CONDOMINIO, nombre: `${MARCA} B`, tipo: "acceso_vehicular" })).id;
  ids.garitaVacia = (await insertar("porteria", { condominio_id: CONDOMINIO, nombre: `${MARCA} vacía`, tipo: "entrada_principal" })).id;
  expect(
    (
      await servicio.from("torre_porteria").insert([
        { condominio_id: CONDOMINIO, torre_id: ids.torreA, porteria_id: ids.garitaA },
        { condominio_id: CONDOMINIO, torre_id: ids.torreB, porteria_id: ids.garitaB },
      ])
    ).error,
  ).toBeNull();

  const { data: admin } = await servicio.from("membresia_condominio").select("usuario_id").eq("condominio_id", CONDOMINIO).eq("rol", "administrador").limit(1).single();
  const visita = (unidad: string) => ({
    condominio_id: CONDOMINIO,
    unidad_id: unidad,
    tipo: "amigos",
    estado: "programada",
    fecha_desde: hoy,
    fecha_hasta: hoy,
    registrada_por: admin!.usuario_id,
    anotaciones_ingreso: MARCA,
  });
  ids.visitaA = (await insertar("visita", visita(ids.unidadA))).id;
  ids.visitaB = (await insertar("visita", visita(ids.unidadB))).id;
  expect(
    (
      await servicio.from("invitado").insert([
        { visita_id: ids.visitaA, nombre: `${MARCA} invitado A`, orden: 0 },
        { visita_id: ids.visitaB, nombre: `${MARCA} invitado B`, orden: 0 },
      ])
    ).error,
  ).toBeNull();
  ids.paqueteA = (await insertar("correspondencia", { condominio_id: CONDOMINIO, unidad_id: ids.unidadA, empresa: MARCA })).id;
  ids.paqueteB = (await insertar("correspondencia", { condominio_id: CONDOMINIO, unidad_id: ids.unidadB, empresa: MARCA })).id;
  ids.chatA = (await insertar("conversacion", { condominio_id: CONDOMINIO, tipo: "area", area: "seguridad", unidad_id: ids.unidadA, nombre: MARCA })).id;
  ids.chatB = (await insertar("conversacion", { condominio_id: CONDOMINIO, tipo: "area", area: "seguridad", unidad_id: ids.unidadB, nombre: MARCA })).id;
  ids.cupoA = (await insertar("estacionamiento", { condominio_id: CONDOMINIO, torre_id: ids.torreA, codigo: "tx-garita-A", tipo: "visitante" })).id;
  ids.cupoB = (await insertar("estacionamiento", { condominio_id: CONDOMINIO, torre_id: ids.torreB, codigo: "tx-garita-B", tipo: "visitante" })).id;
  ids.cupoLibre = (await insertar("estacionamiento", { condominio_id: CONDOMINIO, codigo: "tx-garita-L", tipo: "visitante" })).id;
});

afterAll(async () => {
  await salir();
  // La fila cruda del guardia, como estaba.
  if (membresia) {
    const { error } = await servicio
      .from("membresia_condominio")
      .update({ porteria_id: membresia.porteria_id, permisos: membresia.permisos })
      .eq("id", membresia.id);
    expect(error).toBeNull();
  }
  await limpiar();
  const { data } = await servicio.from("torre").select("id").like("nombre", `${MARCA}%`);
  expect(data ?? []).toHaveLength(0);
});

describe("un guardia con garita ve lo de las torres de su garita", () => {
  beforeAll(async () => {
    await ponerGarita(ids.garitaA);
    await entrarComo(GUARDIA);
  });

  it("las visitas: la de su torre sí, la de la otra no", async () => {
    const ve = await visitasQueVe([ids.visitaA, ids.visitaB]);
    expect(ve).toContain(ids.visitaA);
    expect(ve).not.toContain(ids.visitaB);
  });

  it("lo que cuelga de una visita sigue a la visita", async () => {
    const { data } = await supabase.from("invitado").select("visita_id").in("visita_id", [ids.visitaA, ids.visitaB]);
    expect((data ?? []).map((i) => i.visita_id)).toEqual([ids.visitaA]);
  });

  it("los paquetes: el de su torre sí, el de la otra no", async () => {
    const { data } = await supabase.from("correspondencia").select("id").in("id", [ids.paqueteA, ids.paqueteB]);
    expect((data ?? []).map((p) => p.id)).toEqual([ids.paqueteA]);
  });

  it("registra un paquete de su torre y no uno de la otra", async () => {
    const bien = await supabase.from("correspondencia").insert({ condominio_id: CONDOMINIO, unidad_id: ids.unidadA, empresa: MARCA });
    expect(bien.error).toBeNull();
    const mal = await supabase.from("correspondencia").insert({ condominio_id: CONDOMINIO, unidad_id: ids.unidadB, empresa: MARCA });
    expect(mal.error?.code).toBe("42501");
  });

  it("registra una visita para su torre y no para la otra", async () => {
    const fila = (unidad: string) => ({
      condominio_id: CONDOMINIO,
      unidad_id: unidad,
      tipo: "amigos",
      estado: "programada",
      fecha_desde: hoy,
      fecha_hasta: hoy,
      registrada_por: guardiaId,
      anotaciones_ingreso: MARCA,
    });
    const bien = await supabase.from("visita").insert(fila(ids.unidadA));
    expect(bien.error).toBeNull();
    const mal = await supabase.from("visita").insert(fila(ids.unidadB));
    expect(mal.error?.code).toBe("42501");
  });

  it("el chat de seguridad: el de su torre sí, el de la otra no", async () => {
    const { data } = await supabase.from("conversacion").select("id").in("id", [ids.chatA, ids.chatB]);
    expect((data ?? []).map((c) => c.id)).toEqual([ids.chatA]);
  });

  it("los cupos de visita: el de su torre y el sin torre sí, el de la otra no", async () => {
    const intento = (cupo: string) =>
      supabase.from("asignacion_estacionamiento").insert({ estacionamiento_id: cupo, visita_id: ids.visitaA }).select("id");
    const propio = await intento(ids.cupoA);
    expect(propio.error).toBeNull();
    const libre = await intento(ids.cupoLibre);
    expect(libre.error).toBeNull();
    const ajeno = await intento(ids.cupoB);
    expect(ajeno.error?.code).toBe("42501");
  });

  it("la app le pregunta a la base qué torres le tocan", async () => {
    const { data, error } = await supabase.rpc("ambito_de_mi_garita", { p_condominio_id: CONDOMINIO });
    expect(error).toBeNull();
    expect((data ?? []).map((f: { torre_id: string }) => f.torre_id)).toEqual([ids.torreA]);
  });

  it("cambia de garita y ve lo contrario", async () => {
    await ponerGarita(ids.garitaB);
    await entrarComo(GUARDIA);
    const ve = await visitasQueVe([ids.visitaA, ids.visitaB]);
    expect(ve).toContain(ids.visitaB);
    expect(ve).not.toContain(ids.visitaA);
  });
});

describe("sin garita, o con una garita que no atiende nada, ve todo el edificio", () => {
  it("sin garita", async () => {
    await ponerGarita(null);
    await entrarComo(GUARDIA);
    const ve = await visitasQueVe([ids.visitaA, ids.visitaB]);
    expect(ve.sort()).toEqual([ids.visitaA, ids.visitaB].sort());
    const { data } = await supabase.rpc("ambito_de_mi_garita", { p_condominio_id: CONDOMINIO });
    expect(data ?? []).toHaveLength(0);
  });

  it("con una garita sin torres: no acota, y la administración lo ve en «¿Cuadra todo?»", async () => {
    await ponerGarita(ids.garitaVacia);
    await entrarComo(GUARDIA);
    const ve = await visitasQueVe([ids.visitaA, ids.visitaB]);
    expect(ve.sort()).toEqual([ids.visitaA, ids.visitaB].sort());
  });
});

describe("modificar y borrar", () => {
  /*
    Para modificar o borrar una fila hay que poder leerla primero, así que
    mientras la lectura cierra el paso, las políticas de cambio y de baja no se
    ejercitan solas. Ellas se comprueban con la lectura abierta de par en par
    en `probar-el-guardia-ve-lo-de-su-garita.sql` (sección 8); aquí se
    comprueba lo que ve la persona: que sabiendo el id de la visita de la torre
    B, el guardia de la garita A no la toca.
  */
  it("no puede modificar ni borrar la visita de la torre que no atiende", async () => {
    await ponerGarita(ids.garitaA);
    await entrarComo(GUARDIA);
    const cambio = await supabase.from("visita").update({ anotaciones_ingreso: `${MARCA} x` }).eq("id", ids.visitaB).select("id");
    expect(cambio.data ?? []).toHaveLength(0);
    const baja = await supabase.from("visita").delete().eq("id", ids.visitaB).select("id");
    expect(baja.data ?? []).toHaveLength(0);
    const { data: sigue } = await servicio.from("visita").select("id").eq("id", ids.visitaB);
    expect(sigue).toHaveLength(1);
  });

  it("control positivo: sí puede modificar la de su torre", async () => {
    const { data, error } = await supabase
      .from("visita")
      .update({ anotaciones_ingreso: MARCA })
      .eq("id", ids.visitaA)
      .select("id");
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });
});

describe("la administración y quien no es guardia siguen viendo todo", () => {
  it("la administradora ve las dos visitas y los dos paquetes", async () => {
    await ponerGarita(ids.garitaA);
    await entrarComo(ADMIN);
    const ve = await visitasQueVe([ids.visitaA, ids.visitaB]);
    expect(ve.sort()).toEqual([ids.visitaA, ids.visitaB].sort());
    const { data } = await supabase.from("correspondencia").select("id").in("id", [ids.paqueteA, ids.paqueteB]);
    expect((data ?? []).map((p) => p.id).sort()).toEqual([ids.paqueteA, ids.paqueteB].sort());
  });
});
