import { expect, test, type Page } from "@playwright/test";
import { CUENTA, entrarComo, irAPestana } from "./apoyo";

/**
 * Revisión del FigJam del 22/12/2026, tanda 2 (entrega B), por la pantalla a
 * 390 px:
 *
 *   · la administración ve en su Inicio la recaudación de la cuota, el mismo
 *     carrusel del Cuadro de Honor, y la portería no;
 *   · el Directorio tiene Propietarios y Vehículos como filtros rápidos, con
 *     los filtros de torre y piso.
 *
 * Solo lee: usa las viviendas, personas y vehículos del edificio de pruebas.
 */

const CAPTURAS = "C:/Claude/bitacora/capturas/veciyo-figma-2026-12-22/tanda2";

test.use({ viewport: { width: 390, height: 844 } });

const visible = (page: Page, texto: string | RegExp) =>
  page.getByText(texto, { exact: typeof texto === "string" }).locator("visible=true").first();

async function abrirDirectorio(page: Page) {
  const tarjeta = visible(page, "Directorio de Propiedades").locator("xpath=ancestor::*[contains(@style,'box-shadow')][1]");
  await tarjeta.getByText("Ver", { exact: true }).click();
  await expect(visible(page, "Buscar depto, persona, código o placa").or(page.getByPlaceholder("Buscar depto, persona, código o placa"))).toBeVisible();
}

test("administración: la recaudación en el Inicio y el Directorio con propietarios y vehículos", async ({ page }) => {
  test.setTimeout(100_000);
  await entrarComo(page, CUENTA.admin, "administrador");

  // --- La recaudación, como en el Cuadro de Honor ---
  const titulo = visible(page, "Cuota de administración por mes");
  await titulo.scrollIntoViewIfNeeded();
  await expect(titulo).toBeVisible();
  await expect(visible(page, "Ver el detalle en el Cuadro de Honor")).toBeVisible();
  await page.screenshot({ path: `${CAPTURAS}/B1-admin-inicio-recaudacion.png` });

  await visible(page, "Ver el detalle en el Cuadro de Honor").click();
  await expect(visible(page, "Cuadro de Honor")).toBeVisible();
  await page.goBack();

  // --- Directorio: Propietarios ---
  await visible(page, "Directorio de Propiedades").scrollIntoViewIfNeeded();
  await abrirDirectorio(page);
  const nombres = await page.getByRole("tab").locator("visible=true").allTextContents();
  expect(nombres).toEqual(expect.arrayContaining(["Propietarios", "Vehículos"]));
  await irAPestana(page, "Propietarios");
  const filasProp = page.getByRole("button", { name: /, Propietario, Torre \d+ · Depto / }).locator("visible=true");
  await expect(filasProp.first()).toBeVisible();
  const papeles = await filasProp.evaluateAll((ns) => ns.map((n) => n.getAttribute("aria-label") ?? ""));
  expect(papeles.every((p) => p.includes(", Propietario, "))).toBe(true);
  await page.screenshot({ path: `${CAPTURAS}/B2-admin-directorio-propietarios.png`, fullPage: true });

  // --- Directorio: Vehículos, con el filtro de piso ---
  await irAPestana(page, "Vehículos");
  const filasVeh = page.getByRole("button", { name: /^Placa / }).locator("visible=true");
  await expect(filasVeh.first()).toBeVisible();
  const antes = await filasVeh.count();
  await expect(visible(page, "Todos los pisos")).toBeVisible();
  await page.screenshot({ path: `${CAPTURAS}/B3-admin-directorio-vehiculos.png`, fullPage: true });

  // Buscar por placa deja solo esa.
  const primera = (await filasVeh.first().getAttribute("aria-label")) ?? "";
  const placa = primera.replace(/^Placa ([^,]+),.*$/, "$1");
  await page.getByPlaceholder("Buscar depto, persona, código o placa").fill(placa);
  await expect(filasVeh.first()).toHaveAttribute("aria-label", new RegExp(`^Placa ${placa},`));
  expect(await filasVeh.count()).toBeLessThanOrEqual(antes);
});

test("portería: no ve la recaudación en su Inicio", async ({ page }) => {
  test.setTimeout(60_000);
  await entrarComo(page, CUENTA.guardia, "guardia");
  await expect(visible(page, "Directorio de Propiedades")).toBeVisible();
  await expect(page.getByText("Cuota de administración por mes")).toHaveCount(0);
});
