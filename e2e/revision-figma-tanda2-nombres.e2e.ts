import { expect, test, type Page } from "@playwright/test";
import { CONDOMINIO, CUENTA, entrarComo, irAPestana, servicio, sinError } from "./apoyo";

/**
 * Revisión del FigJam del 22/12/2026, tanda 2 (entrega C), por la pantalla a
 * 390 px: la administración elige en Arquitectura › Condominio que la app diga
 * «condominio» y «apartamento», y la app entera lo usa.
 *
 * Toca la fila del edificio de pruebas: la guarda antes y la devuelve al
 * terminar con la clave de servicio.
 */

const CAPTURAS = "C:/Claude/bitacora/capturas/veciyo-figma-2026-12-22/tanda2";
const SIN = "\u2060";

test.use({ viewport: { width: 390, height: 844 } });

let antes: { tipo_conjunto: "edificio" | "condominio" | null; palabra_vivienda: "departamento" | "apartamento" | null };

test.beforeAll(async () => {
  antes = sinError(
    "vocabulario de antes",
    await servicio.from("condominio").select("tipo_conjunto, palabra_vivienda").eq("id", CONDOMINIO).single(),
  );
});

test.afterAll(async () => {
  sinError("devolver el vocabulario", await servicio.from("condominio").update(antes).eq("id", CONDOMINIO));
});

const visible = (page: Page, texto: string | RegExp) =>
  page.getByText(texto, { exact: typeof texto === "string" }).locator("visible=true").first();

test("administración: elige condominio y apartamento, y la app los usa", async ({ page }) => {
  test.setTimeout(120_000);
  await entrarComo(page, CUENTA.admin, "administrador");

  // Viviendas › Configuración › Arquitectura: la tarjeta del paso a paso no sale si no falta nada.
  await page.getByText("Viviendas", { exact: true }).last().click();
  await page.getByText("Configuración", { exact: true }).first().click();
  await visible(page, /^arquitectura$/i).click();
  await irAPestana(page, "Condominio");

  const titulo = visible(page, "Cómo lo llama la app");
  await titulo.scrollIntoViewIfNeeded();
  await expect(visible(page, `${SIN}Departamento`)).toBeVisible();
  await visible(page, "Sin elegir").click();
  await visible(page, `${SIN}Condominio`).click();
  await visible(page, `${SIN}Departamento`).click();
  await visible(page, `${SIN}Apartamento`).click();
  await page.screenshot({ path: `${CAPTURAS}/C1-admin-nombres-del-edificio.png` });
  await visible(page, "Guardar nombres").click();
  await expect(visible(page, "Nombres guardados: la app ya los usa")).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${CAPTURAS}/C1b-admin-despues-de-guardar.png` });

  // La base lo guardó.
  const guardado = sinError(
    "vocabulario guardado",
    await servicio.from("condominio").select("tipo_conjunto, palabra_vivienda").eq("id", CONDOMINIO).single(),
  );
  expect(guardado).toEqual({ tipo_conjunto: "condominio", palabra_vivienda: "apartamento" });

  // El Directorio ya habla de apartamentos.
  await page.getByText("Inicio", { exact: true }).last().click();
  const tarjeta = visible(page, "Directorio de Propiedades");
  await tarjeta.scrollIntoViewIfNeeded();
  await tarjeta.locator("xpath=ancestor::*[contains(@style,'box-shadow')][1]").getByText("Ver", { exact: true }).click();
  await expect(visible(page, "Apartamentos")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Departamentos" }).locator("visible=true")).toHaveCount(0);
  await expect(visible(page, /Torre \d+ · Apto /)).toBeVisible();
  await page.screenshot({ path: `${CAPTURAS}/C2-admin-directorio-apartamentos.png` });
});
