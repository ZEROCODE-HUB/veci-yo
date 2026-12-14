import { expect, test, type Page } from "@playwright/test";
import { CUENTA, UNIDAD, entrarComo, servicio } from "./apoyo";

/**
 * «Mi plan de renta corta» (03/12/2026, el cliente): el plan tiene su propia
 * pantalla, separada de la configuración, y solo cuenta las verificaciones de
 * antecedentes (TRA y SIRE no tienen límite). La anfitriona de la 102 llega
 * por los tres caminos y compra un paquete en modo de pruebas. Se borra solo
 * el paquete que crea.
 */
const CAPTURAS = process.env.E2E_CAPTURAS;
let antes: string[] = [];

test.use({ viewport: { width: 390, height: 844 } });

const paquetesDeLa102 = async () => {
  const { data, error } = await servicio
    .from("paquete_verificaciones")
    .select("id, simulado")
    .eq("unidad_id", UNIDAD.u102);
  if (error) throw new Error(`No se pudieron leer los paquetes: ${error.message}`);
  return data ?? [];
};

test.beforeAll(async () => {
  antes = (await paquetesDeLa102()).map((p) => p.id);
});

test.afterAll(async () => {
  const nuevos = (await paquetesDeLa102()).map((p) => p.id).filter((id) => !antes.includes(id));
  if (nuevos.length) {
    const { error } = await servicio.from("paquete_verificaciones").delete().in("id", nuevos);
    if (error) throw new Error(`No se pudo borrar el paquete de prueba: ${error.message}`);
  }
});

const visible = (page: Page, texto: string | RegExp) =>
  page.getByText(texto).filter({ visible: true }).first();

async function abrirConfiguracionDeLaVivienda(page: Page) {
  await entrarComo(page, CUENTA.vecino, "propietario");
  await page.getByText("Viviendas", { exact: true }).last().click();
  await page.getByText("Configuración", { exact: true }).first().click();
}

async function esLaPantallaDelPlan(page: Page) {
  await expect(page.getByText("Lo que te queda este mes", { exact: true }).filter({ visible: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(visible(page, "Verificaciones disponibles este mes")).toBeVisible();
  // Sin cupos de TRA ni de SIRE, y nada de la configuración.
  await expect(page.getByText(/(TRA|SIRE) disponibles este mes/)).toHaveCount(0);
  await expect(page.getByText("Guardar configuración")).toHaveCount(0);
}

test("Viviendas › Configuración › «Mi plan de renta corta»: lo que queda, lo usado y comprar en modo de pruebas", async ({ page }) => {
  await abrirConfiguracionDeLaVivienda(page);
  const filaDelPlan = page.getByRole("button", { name: "Mi plan de renta corta" }).filter({ visible: true }).first();
  await filaDelPlan.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/mi-plan-en-el-menu.png` });
  await filaDelPlan.click();

  await esLaPantallaDelPlan(page);
  await expect(visible(page, /^Usaste \d+ este mes$/)).toBeVisible();
  await expect(visible(page, "Tu plan incluye cada mes")).toBeVisible();
  await page.waitForTimeout(500);
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/mi-plan-de-renta-corta.png` });

  await visible(page, /^Comprar \d+ verificaciones extra$/).click();
  await expect(visible(page, /Modo de pruebas/)).toBeVisible();
  await page.waitForTimeout(600);
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/mi-plan-comprar-extra.png` });
  await page.getByText("Pagar (modo de pruebas)", { exact: true }).click();

  // Vence a los 90 días de comprarlo (14/12/2026).
  await expect(visible(page, /^Verificaciones extra \(vencen el \d{2}\/\d{2}\/\d{4}\)$/)).toBeVisible();
  await expect
    .poll(async () => (await paquetesDeLa102()).find((p) => !antes.includes(p.id))?.simulado)
    .toBe(true);
});

test("«Configurar la renta corta» queda solo con la configuración", async ({ page }) => {
  await abrirConfiguracionDeLaVivienda(page);
  await page.getByRole("button", { name: "Configurar la renta corta" }).filter({ visible: true }).first().click();
  await expect(visible(page, "Desactivar la renta corta")).toBeVisible({ timeout: 30_000 });
  await expect(visible(page, "Guardar configuración")).toBeAttached();
  await expect(page.getByText("Lo que te queda este mes", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/disponibles este mes/)).toHaveCount(0);
  // 14/12/2026: el iCal del PMS siempre a la vista y «Seguridad del huésped» con siete equipos.
  await expect(visible(page, "Enlace de iCal de tu PMS u otra plataforma")).toBeAttached();
  await expect(visible(page, "Seguridad del huésped")).toBeAttached();
  await expect(page.getByText("Confianza del departamento")).toHaveCount(0);
  await expect(visible(page, "Dispositivos de detección de fugas de gas")).toBeAttached();
  await page.waitForTimeout(500);
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/configurar-renta-corta.png` });
});

test("desde Visitas › Huéspedes, el atajo lleva a «Mi plan de renta corta»", async ({ page }) => {
  await entrarComo(page, CUENTA.vecino, "propietario");
  await page.getByText("Viviendas", { exact: true }).last().click();
  await page.getByText("Visitas", { exact: true }).last().click();
  await page.getByRole("tab", { name: "Huéspedes", exact: true }).click();
  const atajo = page.getByRole("button", { name: "Tu plan", exact: true }).filter({ visible: true }).first();
  await expect(atajo).toBeVisible({ timeout: 30_000 });
  await expect(visible(page, /^Este mes te quedan \d+ verificaciones de antecedentes$/)).toBeVisible();
  await expect(page.getByText(/(TRA|SIRE) disponibles este mes/)).toHaveCount(0);
  await page.waitForTimeout(500);
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/mi-plan-atajo-huespedes.png` });
  await atajo.click();
  await esLaPantallaDelPlan(page);
});

test("al crear un huésped temporal se ve lo que queda y lleva al plan", async ({ page }) => {
  await entrarComo(page, CUENTA.vecino, "propietario");
  await page.getByText("Viviendas", { exact: true }).last().click();
  await page.getByText("Visitas", { exact: true }).last().click();
  await page.getByText("Huésped Temporal", { exact: true }).filter({ visible: true }).first().click();
  await expect(visible(page, /^Este mes te quedan \d+ verificaciones de antecedentes$/)).toBeVisible({ timeout: 30_000 });
  await expect(visible(page, "Cantidad de invitados")).toBeVisible();
  // 14/12/2026: las dos opciones a la vista, «Sé cuántas» elegida de entrada.
  const sabe = page.getByRole("radio", { name: "Sé cuántas personas vienen" }).filter({ visible: true }).first();
  const noSabe = page.getByRole("radio", { name: "No sé cuántas personas vienen" }).filter({ visible: true }).first();
  await expect(sabe).toHaveAttribute("aria-checked", "true");
  await noSabe.click();
  await expect(visible(page, /Se permitir(á|án) como máximo/)).toBeVisible();
  await sabe.click();
  await page.waitForTimeout(500);
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/mi-plan-al-crear-huesped.png` });
  await expect(visible(page, "Configuración de renta corta")).toBeVisible();
  await page.getByRole("button", { name: "Tu plan", exact: true }).filter({ visible: true }).first().click();
  await esLaPantallaDelPlan(page);
});
