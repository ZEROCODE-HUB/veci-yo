import { expect, test } from "@playwright/test";
import { CUENTA, UNIDAD, entrarComo, servicio } from "./apoyo";

/**
 * La anfitriona de la 102 ve en la configuración de renta corta lo que le
 * queda del plan este mes y compra un paquete de TRA en modo de pruebas
 * (03/12/2026): el cupo sube al instante. Se borra solo el paquete que crea.
 */
const CAPTURAS = process.env.E2E_CAPTURAS;
let antes: string[] = [];

test.use({ viewport: { width: 390, height: 844 } });

test.beforeAll(async () => {
  const { data } = await servicio.from("paquete_reportes").select("id").eq("unidad_id", UNIDAD.u102);
  antes = (data ?? []).map((p) => p.id);
});

test.afterAll(async () => {
  const { data } = await servicio.from("paquete_reportes").select("id").eq("unidad_id", UNIDAD.u102);
  const nuevos = (data ?? []).map((p) => p.id).filter((id) => !antes.includes(id));
  if (nuevos.length) {
    const { error } = await servicio.from("paquete_reportes").delete().in("id", nuevos);
    if (error) throw new Error(`No se pudo borrar el paquete de prueba: ${error.message}`);
  }
});

test("la anfitriona ve su plan del mes y compra TRA extra en modo de pruebas", async ({ page }) => {
  await entrarComo(page, CUENTA.vecino, "propietario");
  await page.getByText("Viviendas", { exact: true }).last().click();
  await page.getByText("Configuración", { exact: true }).first().click();
  await page.getByText("Renta corta (huéspedes)").first().click();

  await expect(page.getByText("Tu plan este mes").filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("TRA disponibles este mes").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("SIRE disponibles este mes").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(/^Usaste \d+ este mes$/).filter({ visible: true }).first()).toBeVisible();
  await page.getByText("Tu plan este mes").first().scrollIntoViewIfNeeded();
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/plan-del-mes.png` });

  await page.getByText(/^Comprar \d+ TRA extra$/).filter({ visible: true }).first().click();
  await expect(page.getByText(/Modo de pruebas/).filter({ visible: true }).first()).toBeVisible();
  await page.waitForTimeout(600);
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/comprar-tra-extra.png` });
  await page.getByText("Pagar (modo de pruebas)", { exact: true }).click();

  await expect(page.getByText("TRA extra (no vencen)").filter({ visible: true }).first()).toBeVisible();
  await page.getByText("TRA extra (no vencen)").first().scrollIntoViewIfNeeded();
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/tra-extra-comprada.png` });

  const { data } = await servicio.from("paquete_reportes").select("id, simulado").eq("unidad_id", UNIDAD.u102);
  const nuevo = (data ?? []).find((p) => !antes.includes(p.id));
  expect(nuevo?.simulado).toBe(true);
});

test("desde Visitas › Huéspedes, el atajo lleva a «Tu plan este mes»", async ({ page }) => {
  await entrarComo(page, CUENTA.vecino, "propietario");
  await page.getByText("Viviendas", { exact: true }).last().click();
  await page.getByText("Visitas", { exact: true }).last().click();
  await page.getByRole("tab", { name: "Huéspedes", exact: true }).click();
  const atajo = page.getByRole("button", { name: "Tu plan este mes" }).filter({ visible: true }).first();
  await expect(atajo).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/^Este mes te quedan: \d+ antecedentes · \d+ TRA · \d+ SIRE$/).filter({ visible: true }).first()).toBeVisible();
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/atajo-al-plan.png` });
  await atajo.click();
  await expect(page.getByText("Desactivar la renta corta").filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("TRA disponibles este mes").filter({ visible: true }).first()).toBeVisible();
});

test("al crear un huésped temporal se ve lo que queda del plan", async ({ page }) => {
  await entrarComo(page, CUENTA.vecino, "propietario");
  await page.getByText("Viviendas", { exact: true }).last().click();
  await page.getByText("Visitas", { exact: true }).last().click();
  await page.getByText("Huésped Temporal", { exact: true }).filter({ visible: true }).first().click();
  const resumen = page.getByText(/^Este mes te quedan: \d+ antecedentes · \d+ TRA · \d+ SIRE$/).filter({ visible: true }).first();
  await expect(resumen).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Cantidad de invitados").filter({ visible: true }).first()).toBeVisible();
  await page.waitForTimeout(500);
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/plan-al-crear-huesped.png` });
  await page.getByRole("button", { name: "Tu plan este mes" }).filter({ visible: true }).first().click();
  await expect(page.getByText("Desactivar la renta corta").filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
});
