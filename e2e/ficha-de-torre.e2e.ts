import { expect, test, type Page } from "@playwright/test";
import { CONDOMINIO, CUENTA, entrarComo, sinError, servicio, irAPestana } from "./apoyo";

/**
 * Ficha de cada torre (10/12/2026): solo lo importante, en lenguaje simple y
 * sin una línea vacía ni con «-». Como administradora, por la pantalla:
 * Arquitectura › Torres con una torre llena (pisos 0 a 12, garitas por nombre,
 * estacionamientos, niveles) y otra sin nada. Lo que crea lleva la marca y se
 * retira por su nombre al empezar y al terminar. Captura a 390 px.
 */

const MARCA = "[prueba] ficha";
const CAPTURA = "docs/capturas/2026-12-10-ficha-torre.png";

test.use({ viewport: { width: 390, height: 844 } });

async function limpiar() {
  const { data: torres } = await servicio.from("torre").select("id").eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`);
  const ids = (torres ?? []).map((t) => t.id);
  sinError("estacionamientos", await servicio.from("estacionamiento").delete().eq("condominio_id", CONDOMINIO).like("codigo", `${MARCA}%`));
  sinError("viviendas", await servicio.from("unidad").delete().eq("condominio_id", CONDOMINIO).like("codigo", `${MARCA}%`));
  if (ids.length) {
    sinError("torre_porteria", await servicio.from("torre_porteria").delete().in("torre_id", ids));
    sinError("nivel_torre", await servicio.from("nivel_torre").delete().in("torre_id", ids));
  }
  sinError("garitas", await servicio.from("porteria").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`));
  sinError("niveles", await servicio.from("nivel_estacionamiento").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`));
  sinError("torres", await servicio.from("torre").delete().eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`));
}

test.beforeAll(async () => {
  await limpiar();
  const llena = sinError(
    "torre llena",
    await servicio.from("torre").insert({ condominio_id: CONDOMINIO, numero: 96, nombre: `${MARCA} llena`, penthouses: 3, almacenes_privados: 4, departamentos_declarados: 40 }).select("id").single(),
  );
  sinError("torre vacía", await servicio.from("torre").insert({ condominio_id: CONDOMINIO, numero: 95, nombre: `${MARCA} vacía` }));
  const garitas = sinError(
    "garitas",
    await servicio.from("porteria").insert([
      { condominio_id: CONDOMINIO, nombre: `${MARCA} Garita principal`, tipo: "entrada_principal" },
      { condominio_id: CONDOMINIO, nombre: `${MARCA} Vehicular`, tipo: "acceso_vehicular" },
    ]).select("id"),
  );
  sinError("enlaces de garitas", await servicio.from("torre_porteria").insert(garitas.map((g) => ({ condominio_id: CONDOMINIO, torre_id: llena.id, porteria_id: g.id }))));
  const nivel = sinError("nivel", await servicio.from("nivel_estacionamiento").insert({ condominio_id: CONDOMINIO, nombre: `${MARCA} Sótano 1`, nomenclatura: "ZF1" }).select("id").single());
  sinError("enlace del nivel", await servicio.from("nivel_torre").insert({ condominio_id: CONDOMINIO, torre_id: llena.id, nivel_id: nivel.id }));
  sinError(
    "viviendas",
    await servicio.from("unidad").insert([
      { condominio_id: CONDOMINIO, torre_id: llena.id, codigo: `${MARCA} 001`, piso: 0, estado: "disponible" },
      { condominio_id: CONDOMINIO, torre_id: llena.id, codigo: `${MARCA} 502`, piso: 5, estado: "disponible" },
      { condominio_id: CONDOMINIO, torre_id: llena.id, codigo: `${MARCA} 1201`, piso: 12, estado: "disponible" },
    ]),
  );
  sinError(
    "estacionamientos",
    await servicio.from("estacionamiento").insert([
      { condominio_id: CONDOMINIO, torre_id: llena.id, nivel_id: nivel.id, codigo: `${MARCA} P1`, tipo: "privado" },
      { condominio_id: CONDOMINIO, torre_id: llena.id, nivel_id: nivel.id, codigo: `${MARCA} V1`, tipo: "visitante" },
      { condominio_id: CONDOMINIO, torre_id: llena.id, nivel_id: nivel.id, codigo: `${MARCA} V2`, tipo: "visitante" },
    ]),
  );
});
test.afterAll(async () => {
  await limpiar();
  const { data } = await servicio.from("torre").select("id").eq("condominio_id", CONDOMINIO).like("nombre", `${MARCA}%`);
  expect(data ?? []).toHaveLength(0);
});

/** El primer texto visible: una pantalla de abajo sigue montada y repite los textos. */
const visible = (page: Page, texto: string) => page.getByText(texto, { exact: true }).locator("visible=true").first();

test("la ficha de la torre dice solo lo importante y ninguna línea sale vacía", async ({ page }) => {
  test.setTimeout(100_000);
  await entrarComo(page, CUENTA.admin, "administrador");
  await page.getByRole("button", { name: /^Ver los \d+ pasos$/ }).click();
  await visible(page, "Registra las garitas").click();
  await irAPestana(page, "Torres");

  const llena = page.getByText(`${MARCA} llena`, { exact: true }).locator("visible=true").first();
  await expect(llena).toBeVisible();
  const tarjeta = llena.locator("xpath=ancestor::*[@tabindex='0'][1]");
  const texto = (await tarjeta.innerText()).replace(/\s+/g, " ");
  expect(texto).toContain("Pisos: 0 a 12");
  expect(texto).toContain("Departamentos: 3");
  expect(texto).toContain(`Garitas: ${MARCA} Garita principal, ${MARCA} Vehicular`);
  expect(texto).toContain("Estacionamientos: 1 privado · 2 de visita");
  expect(texto).toContain(`Niveles de estacionamiento: ${MARCA} Sótano 1`);
  for (const viejo of ["Penthouse", "Almac", "Dptos", "Estac. visita", "Cocheras", "Coch.", "Viviendas"]) {
    expect(texto).not.toContain(viejo);
  }

  const vacia = page.getByText(`${MARCA} vacía`, { exact: true }).locator("visible=true").first();
  await vacia.scrollIntoViewIfNeeded();
  const tarjetaVacia = vacia.locator("xpath=ancestor::*[@tabindex='0'][1]");
  const textoVacio = (await tarjetaVacia.innerText()).replace(/\s+/g, " ");
  expect(textoVacio).toContain("Sin garita");
  expect(textoVacio).not.toMatch(/: ?-|:\s*$/);
  expect(textoVacio).not.toMatch(/Pisos|Departamentos|Garitas|Estacionamientos|Niveles/);

  await tarjeta.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: CAPTURA });
});
