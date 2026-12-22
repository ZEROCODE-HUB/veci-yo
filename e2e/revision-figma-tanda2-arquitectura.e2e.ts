import { expect, test, type Page } from "@playwright/test";
import {
  CONDOMINIO,
  CUENTA,
  entrarComo,
  retirarViviendaSinPropietario,
  sembrarViviendaSinPropietario,
  servicio,
  sinError, irAPestana } from "./apoyo";

/**
 * Revisión del FigJam del 22/12/2026, tanda 2 (entrega A), por la pantalla a
 * 390 px, como administración:
 *
 *   · «Tu edificio, paso a paso» con Condominio, Garitas, Torres y Niveles de
 *     estacionamiento, en ese orden, y Arquitectura con las mismas pestañas;
 *   · una torre con tres departamentos que se eliminan de una vez: uno sin
 *     historia se borra, uno que tuvo un residente se oculta, y la torre
 *     vacía se elimina desde el resultado.
 *
 * Siembra la torre y sus departamentos con la clave de servicio y los retira
 * por sus ids al terminar.
 */

const MARCA = "[prueba] tanda2";
const CAPTURAS = "C:/Claude/bitacora/capturas/veciyo-figma-2026-12-22/tanda2";

test.use({ viewport: { width: 390, height: 844 } });

let torreId = "";
const unidades: string[] = [];
let membresiaId = "";

test.beforeAll(async () => {
  await sembrarViviendaSinPropietario(MARCA);
  const ultima = sinError(
    "última torre",
    await servicio.from("torre").select("numero").eq("condominio_id", CONDOMINIO).order("numero", { ascending: false }).limit(1),
  );
  torreId = sinError(
    "torre",
    await servicio
      .from("torre")
      .insert({ condominio_id: CONDOMINIO, numero: (ultima[0]?.numero ?? 0) + 1, nombre: `${MARCA} torre` })
      .select("id")
      .single(),
  ).id;
  for (const codigo of ["T2-101", "T2-102", "T2-103"]) {
    unidades.push(
      sinError(
        codigo,
        await servicio
          .from("unidad")
          .insert({ condominio_id: CONDOMINIO, torre_id: torreId, codigo: `${MARCA} ${codigo}`, piso: 1 })
          .select("id")
          .single(),
      ).id,
    );
  }
  membresiaId = sinError(
    "residente que ya se fue",
    await servicio
      .from("membresia_unidad")
      .insert({ unidad_id: unidades[1], nombre: MARCA, rol: "residente", activo: false, puede_acceder: false })
      .select("id")
      .single(),
  ).id;
});

test.afterAll(async () => {
  await retirarViviendaSinPropietario(MARCA);
  if (membresiaId) sinError("membresía", await servicio.from("membresia_unidad").delete().eq("id", membresiaId));
  if (unidades.length) sinError("unidades", await servicio.from("unidad").delete().in("id", unidades));
  if (torreId) sinError("torre", await servicio.from("torre").delete().eq("id", torreId));
});

const visible = (page: Page, texto: string | RegExp) =>
  page.getByText(texto, { exact: typeof texto === "string" }).locator("visible=true").first();

test("administración: el orden de Arquitectura y el borrado en bloque", async ({ page }) => {
  test.setTimeout(115_000);
  await entrarComo(page, CUENTA.admin, "administrador");

  // --- La tarjeta, desplegada: Arquitectura en el orden de sus pestañas ---
  await visible(page, /^Ver los \d+ pasos$/).click();
  const filas = await page
    .getByRole("button", { name: /, (listo|pendiente)$/ })
    .locator("visible=true")
    .evaluateAll((ns) => ns.map((n) => (n.getAttribute("aria-label") ?? "").replace(/, (listo|pendiente)$/, "")));
  expect(filas.slice(0, 5)).toEqual([
    "Completa los datos del condominio",
    "Registra las garitas",
    "Crea las torres y sus departamentos",
    "Crea los niveles de estacionamiento",
    "Asigna los propietarios",
  ]);
  await page.screenshot({ path: `${CAPTURAS}/A1-admin-paso-a-paso.png`, fullPage: true });

  // --- Cualquier paso entra a Arquitectura entera, con las mismas palabras ---
  await visible(page, "Registra las garitas").click();
  await expect(visible(page, "Niveles de estacionamiento")).toBeVisible();
  const pestanas = await page
    .getByText(/^(Condominio|Garitas|Torres|Niveles de estacionamiento)$/)
    .locator("visible=true")
    .allTextContents();
  expect(pestanas.slice(0, 4)).toEqual(["Condominio", "Garitas", "Torres", "Niveles de estacionamiento"]);
  await page.screenshot({ path: `${CAPTURAS}/A2-admin-arquitectura-pestanas.png` });

  // --- La torre sembrada: elegir todos y eliminarlos de una vez ---
  await irAPestana(page, "Torres");
  await visible(page, `${MARCA} torre`).click();
  await visible(page, "Seleccionar").click();
  await visible(page, "Seleccionar todos (3)").click();
  await expect(page.getByRole("checkbox", { checked: true }).locator("visible=true")).toHaveCount(3);
  await page.screenshot({ path: `${CAPTURAS}/A3-admin-torre-seleccion.png` });
  await visible(page, "Eliminar (3)").click();
  await expect(visible(page, `¿Eliminar 3 departamentos de ${MARCA} torre?`)).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${CAPTURAS}/A4-admin-confirmar-borrado.png` });
  await visible(page, "Eliminar 3 departamentos").click();

  await expect(visible(page, /^Se eliminaron 2 departamentos\./)).toBeVisible();
  await expect(visible(page, /^1 departamento se ocultó en vez de borrarse/)).toBeVisible();
  await expect(visible(page, `${MARCA} torre quedó sin departamentos.`)).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${CAPTURAS}/A5-admin-resultado-borrado.png` });

  // En la base: dos borrados de verdad, el de historia oculto.
  const quedan = sinError("quedan", await servicio.from("unidad").select("id, deleted_at").in("id", unidades));
  expect(quedan).toHaveLength(1);
  expect(quedan[0].id).toBe(unidades[1]);
  expect(quedan[0].deleted_at).not.toBeNull();

  // --- Y la torre vacía se elimina desde ahí ---
  await visible(page, `Eliminar también ${MARCA} torre`).click();
  await expect(visible(page, "Niveles de estacionamiento")).toBeVisible();
  await expect(page.getByText(`${MARCA} torre`, { exact: true }).locator("visible=true")).toHaveCount(0);
  const torre = sinError("torre", await servicio.from("torre").select("deleted_at").eq("id", torreId).single());
  expect(torre.deleted_at).not.toBeNull();
  await page.screenshot({ path: `${CAPTURAS}/A6-admin-torre-eliminada.png`, fullPage: true });
});
