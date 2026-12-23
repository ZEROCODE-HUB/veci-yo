import { expect, test, type Page } from "@playwright/test";
import {
  CUENTA,
  entrarComo,
  guardiaDeTurnoMientrasDure,
  irAPestana,
  retirarViviendaSinPropietario,
  sembrarViviendaSinPropietario,
} from "./apoyo";

/**
 * Revisión del FigJam del 22/12/2026, tanda 1, por la pantalla a 390 px.
 *
 * Administración: «Tu edificio, paso a paso» con su aviso y sin «No aplica»;
 * el Inicio sin «Gestión y Renta Corta» y con «Ver detalle» y «Registrar» en
 * la tarjeta de tráfico; la torre con su aviso, sus departamentos por piso y
 * la ventana de eliminar; Condominio sin tipologías; y Viviendas › Gestión y
 * Renta Corta con «Reglamentos» y el directorio de la oficina.
 * Portería: conserva «Gestión y Renta Corta».
 *
 * Siembra la vivienda sin propietario que deja la tarjeta a la vista (se
 * retira por su marca) y pone de turno al guardia (se devuelve lo que había).
 */

const MARCA = "[prueba] figma";
const CAPTURAS = "C:/Claude/bitacora/capturas/veciyo-figma-2026-12-22";

test.use({ viewport: { width: 390, height: 844 } });

let devolverElTurno: (() => Promise<void>) | null = null;

test.beforeAll(async () => {
  await sembrarViviendaSinPropietario(MARCA);
  devolverElTurno = await guardiaDeTurnoMientrasDure();
});
test.afterAll(async () => {
  await retirarViviendaSinPropietario(MARCA);
  await devolverElTurno?.();
});

/** El primer texto visible: una pantalla de abajo sigue montada y repite los textos. */
const visible = (page: Page, texto: string | RegExp) =>
  page.getByText(texto, { exact: typeof texto === "string" }).locator("visible=true").first();

const AVISO =
  "Esta sección desaparecerá cuando termines todos los pasos para configurar tu edificio. Después podrás editarlo desde el menú Viviendas.";

test("administración: inicio, torres, condominio y gestión y renta corta", async ({ page }) => {
  test.setTimeout(110_000);
  await entrarComo(page, CUENTA.admin, "administrador");

  // --- Inicio: la tarjeta, ya cargada y desplegada ---
  await expect(visible(page, AVISO)).toBeVisible();
  await visible(page, /^Ver los \d+ pasos$/).click();
  await expect(visible(page, "Asigna los propietarios")).toBeVisible();
  await expect(visible(page, "Ocultar")).toBeVisible();
  await expect(page.getByText("No aplica", { exact: true }).locator("visible=true")).toHaveCount(0);
  await page.screenshot({ path: `${CAPTURAS}/01-admin-inicio-paso-a-paso.png`, fullPage: true });

  // --- Inicio: el tráfico con sus botones, y sin «Gestión y Renta Corta» ---
  await expect(visible(page, "Directorio de Propiedades")).toBeVisible();
  await expect(page.getByText("Gestión y Renta Corta", { exact: true }).locator("visible=true")).toHaveCount(0);
  await expect(visible(page, /^(Hoy no hay ingresos, salidas ni reservas|Nombre)$/)).toBeVisible();
  await visible(page, "Ingresos, salidas y reservas").scrollIntoViewIfNeeded();
  await expect(visible(page, "Ver detalle")).toBeVisible();
  await expect(visible(page, "Registrar")).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${CAPTURAS}/02-admin-inicio-trafico.png`, fullPage: true });

  // --- Arquitectura › Torres ---
  await visible(page, "Asigna los propietarios").scrollIntoViewIfNeeded();
  await visible(page, "Asigna los propietarios").click();
  // Arquitectura abre en el primer paso que falte, y el edificio de prueba no tiene NIT.
  await irAPestana(page, "Torres");
  const aviso = visible(page, "Toca para ver departamentos, estacionamientos y depósitos");
  await expect(aviso).toBeVisible();
  await page.screenshot({ path: `${CAPTURAS}/03-admin-torres-aviso.png` });

  // --- Condominio, sin tipologías ---
  await visible(page, "Condominio").click();
  await expect(visible(page, "Equipo Administrativo")).toBeVisible();
  await expect(page.getByText(/Tipolog/)).toHaveCount(0);
  await visible(page, "Torres").click();
  await expect(aviso).toBeVisible();

  // La ventana de eliminar de una torre con departamentos.
  await page.getByRole("button", { name: /^Opciones de / }).locator("visible=true").first().click();
  await visible(page, "Eliminar").click();
  await expect(visible(page, "Para eliminar la torre, primero elimina sus departamentos. Dentro de la torre, toca «Seleccionar» para elegirlos todos y eliminarlos de una vez.")).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${CAPTURAS}/04-admin-eliminar-torre.png` });
  await visible(page, "Ver sus departamentos").click();

  // Departamentos en orden de piso y con su estado legible.
  await expect(visible(page, /^(Disponible|Pendiente de aceptar|Aceptado)$/)).toBeVisible();
  await expect(page.getByText("Invitado", { exact: true }).locator("visible=true")).toHaveCount(0);
  await page.screenshot({ path: `${CAPTURAS}/05-admin-departamentos.png`, fullPage: true });

  // --- Viviendas › Gestión y Renta Corta ---
  await page.goto("/");
  await visible(page, "Viviendas").click();
  await visible(page, "Gestión y Renta Corta").click();
  await expect(page.getByRole("heading", { name: "Reglamentos" }).locator("visible=true")).toBeVisible();
  await expect(visible(page, "Directorio Oficina y Administración")).toBeVisible();
  await page.screenshot({ path: `${CAPTURAS}/06-admin-gestion-y-renta-corta.png`, fullPage: true });
});

test("portería: conserva «Gestión y Renta Corta» en su Inicio", async ({ page }) => {
  await entrarComo(page, CUENTA.guardia, "guardia");
  await expect(visible(page, "Gestión y Renta Corta")).toBeVisible();
  await expect(visible(page, "Ingresos, salidas y reservas")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(visible(page, "Correspondencia")).toBeVisible();
  await page.screenshot({ path: `${CAPTURAS}/07-guardia-inicio.png`, fullPage: true });
});
