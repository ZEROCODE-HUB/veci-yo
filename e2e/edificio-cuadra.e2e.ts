import { expect, test, type Page } from "@playwright/test";
import {
  CONDOMINIO,
  CUENTA,
  UNIDAD,
  entrarComo,
  retirarViviendaSinPropietario,
  sembrarViviendaSinPropietario,
  servicio,
  sinError,
} from "./apoyo";

/**
 * El edificio cuadra (10/12/2026): garitas, niveles y torres enlazados.
 *
 * Como administradora, por la pantalla: crea una garita, un sótano compartido y
 * una torre que empieza en el piso 0: los formularios nuevos ya vienen con lo
 * que cuadra marcado. Como guardia, con y sin garita: ve solo lo de su garita, o todo si no
 * tiene.
 *
 * Todo lo que se crea lleva la marca y se retira por su id al terminar; el
 * guardia vuelve a su garita de antes. Las capturas van a docs/capturas.
 */

const MARCA = "[prueba] cuadra";
const MARCA_VISITA = "E2E cuadra visita";
const CAPTURA = "docs/capturas/2026-12-10-cuadra";

test.use({ viewport: { width: 390, height: 844 } });

const TORRE_1 = "22222222-2222-2222-2222-222222222221";
const TORRE_2 = "22222222-2222-2222-2222-222222222222";

let membresiaGuardia: { id: string; porteria_id: string | null } | null = null;
let turnoPuesto: string | null = null;
let turnoQueHabia: Record<string, unknown> | null = null;
let hoy = "";

const ids = { garita: "", nivel: "", torre: "", visita1: "", visita2: "" };

async function limpiar() {
  await retirarViviendaSinPropietario(MARCA);
  const visitas = (await servicio.from("visita").select("id").eq("anotaciones_ingreso", MARCA_VISITA)).data ?? [];
  for (const v of visitas) {
    await servicio.from("notificacion").delete().eq("entidad_id", v.id);
    await servicio.from("invitado").delete().eq("visita_id", v.id);
    sinError("borrar la visita", await servicio.from("visita").delete().eq("id", v.id));
  }
  const torres = (await servicio.from("torre").select("id").eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`)).data ?? [];
  const torreIds = torres.map((t) => t.id);
  const niveles = (await servicio.from("nivel_estacionamiento").select("id").eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`)).data ?? [];
  if (niveles.length) {
    sinError("cupos", await servicio.from("estacionamiento").delete().in("nivel_id", niveles.map((n) => n.id)));
  }
  if (torreIds.length) {
    sinError("unidades", await servicio.from("unidad").delete().in("torre_id", torreIds));
    sinError("torres", await servicio.from("torre").delete().in("id", torreIds));
  }
  sinError("niveles", await servicio.from("nivel_estacionamiento").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`));
  sinError("garitas", await servicio.from("porteria").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`));
}

async function ponerGarita(porteriaId: string | null) {
  sinError("garita del guardia", await servicio.from("membresia_condominio").update({ porteria_id: porteriaId }).eq("id", membresiaGuardia!.id));
}

test.beforeAll(async () => {
  await limpiar();
  // La tarjeta del inicio solo sale con algún paso pendiente: una vivienda sin propietario lo deja.
  await sembrarViviendaSinPropietario(MARCA);
  hoy = String(sinError("hoy", await servicio.rpc("hoy_en_el_edificio", { p_condominio_id: CONDOMINIO })));
  const { data: usuarios } = await servicio.auth.admin.listUsers({ perPage: 1000 });
  const guardia = usuarios.users.find((u) => u.email === CUENTA.guardia);
  membresiaGuardia = sinError(
    "membresía del guardia",
    await servicio
      .from("membresia_condominio")
      .select("id, porteria_id")
      .eq("usuario_id", guardia?.id ?? "")
      .eq("condominio_id", CONDOMINIO)
      .eq("rol", "guardia")
      .single(),
  );
  const { data: habia } = await servicio.from("turno_override").select("*").eq("membresia_id", membresiaGuardia!.id).eq("fecha", hoy).maybeSingle();
  if (habia) {
    turnoQueHabia = habia;
    sinError("apartar el turno de hoy", await servicio.from("turno_override").delete().eq("id", habia.id));
  }
  const puesto = sinError(
    "poner de turno",
    await servicio
      .from("turno_override")
      .insert({ membresia_id: membresiaGuardia!.id, fecha: hoy, hora_inicio: "00:00", hora_fin: "23:59:59", motivo: "[prueba] de turno mientras dura la prueba" })
      .select("id")
      .single(),
  );
  turnoPuesto = puesto.id;
});

test.afterAll(async () => {
  if (membresiaGuardia) await ponerGarita(membresiaGuardia.porteria_id);
  if (turnoPuesto) sinError("quitar el turno", await servicio.from("turno_override").delete().eq("id", turnoPuesto));
  if (turnoQueHabia) sinError("devolver el turno de antes", await servicio.from("turno_override").insert(turnoQueHabia));
  await limpiar();
  const { data } = await servicio.from("torre").select("id").like("nombre", `${MARCA}%`);
  expect(data ?? []).toHaveLength(0);
});

/** El primer texto visible: una pantalla de abajo sigue montada y repite los textos. */
const visible = (page: Page, texto: string) => page.getByText(texto, { exact: true }).locator("visible=true").first();

/** Una casilla de enlace: su nombre accesible es «pregunta + opción». */
const casilla = (page: Page, pregunta: string, opcion: string) =>
  page.getByRole("checkbox", { name: `${pregunta} ${opcion}`, exact: true });

/** Un formulario nuevo trae todo marcado (10/12/2026): deja marcadas solo estas. */
async function dejarMarcadas(page: Page, pregunta: string, opciones: string[]) {
  const todas = page.getByRole("checkbox");
  const total = await todas.count();
  for (let i = 0; i < total; i++) {
    const c = todas.nth(i);
    const etiqueta = (await c.getAttribute("aria-label")) ?? "";
    if (!etiqueta.startsWith(`${pregunta} `)) continue;
    const marcada = (await c.getAttribute("aria-checked")) === "true";
    if (marcada !== opciones.includes(etiqueta.slice(pregunta.length + 1))) await c.click();
  }
}

async function abrirArquitectura(page: Page) {
  // La tarjeta del inicio va plegada (actualización 169): se despliega para ver todos los pasos.
  await page.getByRole("button", { name: /^Ver los \d+ pasos$/ }).click();
  await visible(page, "Registra las garitas").click();
}

test("la administradora crea garita, sótano y torre con piso 0, y todo viene enlazado por defecto", async ({ page }) => {
  test.setTimeout(100_000);
  await entrarComo(page, CUENTA.admin, "administrador");
  await abrirArquitectura(page);

  // --- Garita, con la torre 1 marcada ---
  await page.getByText("+ Nueva garita", { exact: true }).click();
  await page.getByPlaceholder("Ej: Principal").fill(`${MARCA} garita`);
  await expect(page.getByText("¿Qué torres atiende?")).toBeVisible();
  // Una garita principal nueva ya viene con todas las torres marcadas.
  await expect(casilla(page, "¿Qué torres atiende?", "Torre 1")).toHaveAttribute("aria-checked", "true");
  await dejarMarcadas(page, "¿Qué torres atiende?", ["Torre 1"]);
  await page.screenshot({ path: `${CAPTURA}-1-garita-con-casillas.png` });
  await page.getByText("Guardar", { exact: true }).last().click();
  await expect(page.getByText(`${MARCA} garita`).first()).toBeVisible();
  await expect(page.getByText("Atiende: Torre 1").first()).toBeVisible();
  await page.screenshot({ path: `${CAPTURA}-2-lista-de-garitas.png` });
  ids.garita = sinError("la garita", await servicio.from("porteria").select("id").eq("nombre", `${MARCA} garita`).single()).id;

  // --- Sótano compartido por las torres 1 y 2 ---
  await visible(page, "Niveles").click();
  await page.getByText("+ Nuevo nivel de estacionamiento", { exact: true }).click();
  await page.getByPlaceholder("Ej: Sótano 1 o Planta baja").fill(`${MARCA} sótano`);
  await page.getByPlaceholder("Ej: AS1").fill("ZC1");
  await dejarMarcadas(page, "¿Qué torres usan este nivel?", ["Torre 1", "Torre 2"]);
  await page.screenshot({ path: `${CAPTURA}-3-sotano-compartido.png` });
  await page.getByText("Guardar", { exact: true }).last().click();
  await expect(page.getByText(`${MARCA} sótano`).first()).toBeVisible();
  ids.nivel = sinError("el nivel", await servicio.from("nivel_estacionamiento").select("id").eq("nombre", `${MARCA} sótano`).single()).id;
  const enlacesNivel = sinError("enlaces del nivel", await servicio.from("nivel_torre").select("torre_id").eq("nivel_id", ids.nivel));
  expect(enlacesNivel.map((e) => e.torre_id).sort()).toEqual([TORRE_1, TORRE_2]);

  // --- Torre que empieza en el piso 0, con las casillas de garita y nivel ---
  await visible(page, "Torres").click();
  await page.getByText("+ Nueva torre", { exact: true }).click();
  await page.getByPlaceholder("Ej: Torre A").fill(`${MARCA} torre`);
  await page.getByLabel("Desde el piso", { exact: true }).fill("0");
  await page.getByLabel("Hasta el piso", { exact: true }).fill("0");
  await page.getByLabel("Por piso", { exact: true }).fill("2");
  await expect(page.getByText("¿Qué garitas la atienden?")).toBeVisible();
  // Una torre nueva ya viene con las garitas principales y los niveles compartidos marcados.
  await expect(casilla(page, "¿Qué garitas la atienden?", `${MARCA} garita`)).toHaveAttribute("aria-checked", "true");
  await expect(casilla(page, "¿Qué niveles de estacionamiento usa?", `${MARCA} sótano (ZC1)`)).toHaveAttribute("aria-checked", "true");
  await page.screenshot({ path: `${CAPTURA}-4-torre-piso-0-con-casillas.png`, fullPage: true });
  await page.getByText("Crear torre", { exact: true }).click();
  await expect(page.getByText(`${MARCA} torre`).first()).toBeVisible();
  ids.torre = sinError("la torre", await servicio.from("torre").select("id").eq("nombre", `${MARCA} torre`).single()).id;

  // Piso 0: sin pisos negativos, y la numeración sigue el patrón del edificio.
  const unidades = sinError("unidades de la torre", await servicio.from("unidad").select("codigo, piso").eq("torre_id", ids.torre).order("codigo"));
  expect(unidades.length).toBeGreaterThan(0);
  expect(unidades.every((u) => u.piso >= 0)).toBe(true);
  expect(unidades.some((u) => u.piso === 0)).toBe(true);
  // Desde el 11/12/2026, desde la segunda torre el código lleva delante la letra de la torre (T4-001).
  expect(unidades.filter((u) => u.piso === 0).map((u) => u.codigo.replace(/^.*-/, ""))).toEqual(["001", "002"]);
  const enlaces = sinError("enlaces de la torre", await servicio.from("torre_porteria").select("porteria_id").eq("torre_id", ids.torre));
  expect(enlaces.map((e) => e.porteria_id)).toContain(ids.garita);
  await page.screenshot({ path: `${CAPTURA}-5-torres-con-conteos.png`, fullPage: true });
});

test("el guardia con garita ve solo lo de su garita; sin garita, todo", async ({ page }) => {
  test.setTimeout(100_000);
  const { data: admin } = await servicio.from("membresia_condominio").select("usuario_id").eq("condominio_id", CONDOMINIO).eq("rol", "administrador").limit(1).single();
  const visita = (unidad: string) => ({
    condominio_id: CONDOMINIO,
    unidad_id: unidad,
    tipo: "amigos",
    estado: "programada",
    fecha_desde: hoy,
    fecha_hasta: hoy,
    registrada_por: admin!.usuario_id,
    anotaciones_ingreso: MARCA_VISITA,
  });
  ids.visita1 = sinError("visita 101", await servicio.from("visita").insert(visita(UNIDAD.u101)).select("id").single()).id;
  ids.visita2 = sinError("visita 205", await servicio.from("visita").insert(visita(UNIDAD.u205)).select("id").single()).id;
  sinError(
    "invitados",
    await servicio.from("invitado").insert([
      { visita_id: ids.visita1, nombre: "Ana Torre Uno", orden: 0 },
      { visita_id: ids.visita2, nombre: "Beto Torre Dos", orden: 0 },
    ]),
  );
  // Una garita que solo atiende la torre 1 (la de la 101).
  const garita = sinError("garita", await servicio.from("porteria").insert({ condominio_id: CONDOMINIO, nombre: `${MARCA} solo torre 1`, tipo: "entrada_principal" }).select("id").single());
  sinError("enlace", await servicio.from("torre_porteria").insert({ condominio_id: CONDOMINIO, torre_id: TORRE_1, porteria_id: garita.id }));

  // Con garita
  await ponerGarita(garita.id);
  await entrarComo(page, CUENTA.guardia, "guardia");
  await visible(page, "Portería").click();
  await visible(page, "Visitas").click();
  await expect(page.getByText("Ana Torre Uno").first()).toBeVisible();
  await expect(page.getByText("Beto Torre Dos")).toHaveCount(0);
  await page.screenshot({ path: `${CAPTURA}-7-guardia-con-garita.png` });

  // Sin garita: ve todo
  await ponerGarita(null);
  await page.reload();
  await visible(page, "Portería").click();
  await visible(page, "Visitas").click();
  await expect(page.getByText("Ana Torre Uno").first()).toBeVisible();
  await expect(page.getByText("Beto Torre Dos").first()).toBeVisible();
  await page.screenshot({ path: `${CAPTURA}-8-guardia-sin-garita.png` });
});
