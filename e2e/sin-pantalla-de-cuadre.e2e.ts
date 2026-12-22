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
 * Sin pantalla «¿Cuadra todo?» (10/12/2026): la tarjeta «Tu edificio, paso a
 * paso» va plegada y ya no tiene el paso de revisar, y lo que queda suelto lo
 * dice una etiqueta en su lista.
 *
 * Como administradora, por la pantalla: mira la tarjeta plegada y desplegada,
 * crea una garita y un nivel sin marcar ninguna torre y comprueba la etiqueta
 * «Sin torres». Todo lo que crea lleva la marca y se retira por su nombre al
 * empezar y al terminar. Capturas a 390 px en docs/capturas.
 */

const MARCA = "[prueba] sin cuadra";
const CAPTURA = "docs/capturas/2026-12-10-sin-cuadra";

test.use({ viewport: { width: 390, height: 844 } });

async function limpiar() {
  await retirarViviendaSinPropietario(MARCA);
  sinError("torres", await servicio.from("torre").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`));
  sinError("niveles", await servicio.from("nivel_estacionamiento").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`));
  sinError("garitas", await servicio.from("porteria").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`));
}

test.beforeAll(async () => {
  await limpiar();
  // Sin un paso pendiente la tarjeta no sale: una vivienda sin propietario la deja a la vista.
  await sembrarViviendaSinPropietario(MARCA);
  // Una torre que ninguna garita atiende, para ver su etiqueta.
  sinError("torre suelta", await servicio.from("torre").insert({ condominio_id: CONDOMINIO, numero: 98, nombre: `${MARCA} torre` }));
});
test.afterAll(async () => {
  await limpiar();
  const { data } = await servicio.from("porteria").select("id").like("nombre", `${MARCA}%`);
  expect(data ?? []).toHaveLength(0);
});

/** El primer texto visible: una pantalla de abajo sigue montada y repite los textos. */
const visible = (page: Page, texto: string) => page.getByText(texto, { exact: true }).locator("visible=true").first();

/** Un formulario nuevo trae todo marcado: desmarca todas las casillas de una pregunta. */
async function desmarcarTodas(page: Page, pregunta: string) {
  const casillas = page.getByRole("checkbox");
  const total = await casillas.count();
  for (let i = 0; i < total; i++) {
    const c = casillas.nth(i);
    if (!((await c.getAttribute("aria-label")) ?? "").startsWith(`${pregunta} `)) continue;
    if ((await c.getAttribute("aria-checked")) === "true") await c.click();
  }
}

test("la tarjeta va plegada, sin el paso de cuadrar, y las listas avisan lo que está suelto", async ({ page }) => {
  test.setTimeout(100_000);
  await entrarComo(page, CUENTA.admin, "administrador");

  // --- La tarjeta plegada: un solo paso y el enlace para ver todos ---
  const verTodos = page.getByRole("button", { name: /^Ver los \d+ pasos$/ });
  await expect(verTodos).toBeVisible();
  await expect(page.getByText("Revisa que todo cuadre")).toHaveCount(0);
  await page.screenshot({ path: `${CAPTURA}-1-tarjeta-plegada.png` });
  await verTodos.click();
  await expect(page.getByRole("button", { name: "Ver menos" })).toBeVisible();
  await expect(page.getByText("Revisa que todo cuadre")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "ZONAS COMUNES" })).toBeVisible();
  await page.screenshot({ path: `${CAPTURA}-2-tarjeta-desplegada.png`, fullPage: true });

  // --- Arquitectura: ya no hay pestaña «¿Cuadra todo?» ---
  await visible(page, "Registra las garitas").click();
  await expect(page.getByText("¿Cuadra todo?")).toHaveCount(0);
  // Desde el 22/12/2026 entra a Arquitectura en el primer paso que falta.
  await irAPestana(page, "Garitas");

  // --- Una garita nueva trae todas las torres marcadas; la dejo sin ninguna ---
  await page.getByText("+ Nueva garita", { exact: true }).click();
  await page.getByPlaceholder("Ej: Principal").fill(`${MARCA} garita`);
  const primera = page.getByRole("checkbox", { name: /^¿Qué torres atiende\? / }).first();
  await expect(primera).toHaveAttribute("aria-checked", "true");
  await page.screenshot({ path: `${CAPTURA}-3-garita-nueva-con-torres-marcadas.png` });
  await desmarcarTodas(page, "¿Qué torres atiende?");
  await page.getByText("Guardar", { exact: true }).last().click();
  await expect(page.getByText(`${MARCA} garita`).first()).toBeVisible();
  await expect(page.getByText("Sin torres", { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: `${CAPTURA}-4-garita-sin-torres.png`, fullPage: true });

  // --- Un nivel nuevo, igual ---
  await irAPestana(page, "Niveles de estacionamiento");
  await page.getByText("+ Nuevo nivel de estacionamiento", { exact: true }).click();
  await page.getByPlaceholder("Ej: Sótano 1 o Planta baja").fill(`${MARCA} nivel`);
  await page.getByPlaceholder("Ej: AS1").fill("ZS1");
  await expect(page.getByRole("checkbox", { name: /^¿Qué torres usan este nivel\? / }).first()).toHaveAttribute("aria-checked", "true");
  await desmarcarTodas(page, "¿Qué torres usan este nivel?");
  await page.getByText("Guardar", { exact: true }).last().click();
  await expect(page.getByText(`${MARCA} nivel`).first()).toBeVisible();
  await expect(page.getByText("Sin torres", { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: `${CAPTURA}-5-nivel-sin-torres.png`, fullPage: true });

  // --- Torres: una torre nueva trae la garita principal marcada; si la quita, queda «Sin garita» en la lista ---
  await irAPestana(page, "Torres");
  await expect(page.getByText(`${MARCA} torre`).first()).toBeVisible();
  await expect(page.getByText("Sin garita", { exact: true })).toHaveCount(1);
  await page.getByText("Sin garita", { exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${CAPTURA}-7-torre-sin-garita.png` });
  await expect(page.getByText("¿Qué garitas la atienden?")).toHaveCount(0);
  await page.getByText("+ Nueva torre", { exact: true }).click();
  await page.getByText("¿Qué garitas la atienden?").scrollIntoViewIfNeeded();
  await expect(page.getByRole("checkbox", { name: /^¿Qué garitas la atienden\? / }).first()).toHaveAttribute("aria-checked", "true");
  // Deja terminar la animación de la ventana antes de la captura.
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${CAPTURA}-6-torre-nueva-con-enlaces-marcados.png` });
  await page.keyboard.press("Escape");
});
