import { expect, test } from "@playwright/test";
import { CONDOMINIO, CUENTA, UNIDAD, entrarComo, guardiaDeTurnoMientrasDure, servicio, sinError } from "./apoyo";

/**
 * La portería registra a un amigo que llega sin documento (16/11/2026, pedido
 * del cliente: «Si es Amigo o Familiar no pide documento — depende de la regla
 * del edificio»).
 *
 * De punta a punta y por la pantalla: Inicio › Registrar › «Amigos -
 * Familiares», la vivienda, el nombre, quién aprobó, y Aceptar. Con la regla
 * del edificio apagada --que es como viene-- el documento sale «opcional» y la
 * visita queda dentro, a nombre del guardia.
 *
 * Sin la marca `[prueba` a propósito: la limpieza global de vitest barre esas
 * visitas, y esta se limpia aquí, por id.
 */

const MARCA = `E2E porteria amigo ${Date.now()}`;

let devolverElTurno: (() => Promise<void>) | null = null;

test.beforeAll(async () => {
  sinError(
    "regla apagada",
    await servicio.from("condominio").update({ documento_amigos_obligatorio: false }).eq("id", CONDOMINIO),
  );
  devolverElTurno = await guardiaDeTurnoMientrasDure();
});

test.afterAll(async () => {
  await devolverElTurno?.();
  const { data } = await servicio.from("visita").select("id").eq("anotaciones_ingreso", MARCA);
  for (const v of data ?? []) {
    await servicio.from("notificacion").delete().eq("entidad_id", v.id);
    await servicio.from("invitado").delete().eq("visita_id", v.id);
    sinError("borrar la visita", await servicio.from("visita").delete().eq("id", v.id));
  }
});

test("el guardia registra a un amigo sin documento", async ({ page }) => {
  const guardiaId = await entrarComo(page, CUENTA.guardia, "guardia");

  await page.getByText("Registrar", { exact: true }).first().click();
  // Solo las dos que le tocan.
  await expect(page.getByText("Amigos - Familiares").first()).toBeVisible();
  await expect(page.getByText("Profesional Temporal").first()).toBeVisible();
  await expect(page.getByText("Profesional Permanente")).toHaveCount(0);
  await page.getByText("Amigos - Familiares").first().click();

  await page.getByRole("button", { name: /^Torre \*:/ }).click();
  await page.getByRole("menuitem", { name: "Torre 1", exact: true }).click();
  await page.getByRole("button", { name: /^Depto \*:/ }).click();
  await page.getByRole("menuitem", { name: "101", exact: true }).click();

  await page.getByPlaceholder("Nombre completo").fill("Laura Gómez");
  // Con la regla del edificio apagada no se le pide.
  await expect(page.getByText("Documento (opcional)")).toBeVisible();
  await page.getByPlaceholder("Nombre de quien aprobó").fill("Guillermo");
  await page.getByPlaceholder(/Ej\.: ingresó con una maleta/).fill(MARCA);

  await page.getByText("Aceptar", { exact: true }).click();
  await expect(page.getByText("Visita registrada")).toBeVisible();

  const visita = sinError(
    "la visita",
    await servicio
      .from("visita")
      .select("id, estado, tipo, unidad_id, registrada_por, autorizada_por_nombre")
      .eq("anotaciones_ingreso", MARCA)
      .single(),
  );
  expect(visita).toMatchObject({
    estado: "ingresada",
    tipo: "amigos",
    unidad_id: UNIDAD.u101,
    registrada_por: guardiaId,
    autorizada_por_nombre: "Guillermo",
  });
  const gente = sinError(
    "la persona",
    await servicio.from("invitado").select("nombre, documento_numero, llego").eq("visita_id", visita.id),
  );
  expect(gente).toEqual([{ nombre: "Laura Gómez", documento_numero: null, llego: true }]);
});
