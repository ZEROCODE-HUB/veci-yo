import { expect, test } from "@playwright/test";
import { CUENTA, entrarComo } from "./apoyo";

/**
 * Lo que le queda a la anfitriona de la 102 en Visitas › Huéspedes
 * (01/12/2026): las verificaciones de antecedentes, la TRA y el SIRE del mes,
 * los extra que no vencen y el botón para comprar más, que pide confirmar.
 *
 * No compra: se abre la confirmación y se cancela. Comprar crea un cobro.
 */

test("la anfitriona ve sus cupos del mes y puede comprar extra", async ({ page }) => {
  await entrarComo(page, CUENTA.vecino, "propietario");
  // Sofía no vive en la 102: las visitas están en Viviendas › Visitas.
  await page.getByText("Viviendas", { exact: true }).last().click();
  await page.getByText("Visitas", { exact: true }).last().click();
  await page.getByRole("tab", { name: "Huéspedes", exact: true }).click();

  await expect(page.getByText("Verificaciones disponibles este mes").filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("TRA disponibles este mes").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("SIRE disponibles este mes").filter({ visible: true }).first()).toBeVisible();
  // Ninguna fecha de vencimiento: los extra no vencen.
  await expect(page.getByText(/\(vence /)).toHaveCount(0);

  // El botón está aunque queden muchas, y antes de comprar pide confirmar.
  await page.getByText(/^Comprar \d+ verificaciones extra$/).last().click();
  await expect(page.getByText(/No vencen: se usan solo cuando se acaban las de tu mes/).filter({ visible: true }).first()).toBeVisible();
  await page.getByText("Cancelar", { exact: true }).filter({ visible: true }).last().click();
  await expect(page.getByText(/No vencen: se usan solo cuando se acaban las de tu mes/)).toHaveCount(0);
});
