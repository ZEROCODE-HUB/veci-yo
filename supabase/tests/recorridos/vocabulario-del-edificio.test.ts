import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { entrarComo, salir, servicio } from "./cliente";
import { guardarVocabulario, obtenerVocabularioElegido } from "@/features/administrador/services/condominio.repo";
import { obtenerVocabulario } from "@/shared/services/vocabulario.repo";

/**
 * Recorrido: cómo llama la app al conjunto y a sus viviendas (22/12/2026,
 * FigJam #1).
 *
 *   · sin elegir, la vivienda se llama como en su país (`pais.palabra_vivienda`);
 *   · la administración elige y lo elegido gana;
 *   · una vecina no puede cambiarlo, y alguien de otro edificio ni lo lee.
 *
 * Toca la fila del edificio de pruebas: guarda las dos columnas crudas y las
 * devuelve con una escritura directa.
 */

const CONDOMINIO = "11111111-1111-1111-1111-111111111111";
const ADMIN = "admin@veciyo.test";
const VECINA = "vecino@veciyo.test";
const AJENA = "admin2@veciyo.test";

let antes: { tipo_conjunto: "edificio" | "condominio" | null; palabra_vivienda: "departamento" | "apartamento" | null };

beforeAll(async () => {
  const { data, error } = await servicio
    .from("condominio")
    .select("tipo_conjunto, palabra_vivienda")
    .eq("id", CONDOMINIO)
    .single();
  expect(error).toBeNull();
  antes = data!;
});

afterAll(async () => {
  const { error } = await servicio.from("condominio").update(antes).eq("id", CONDOMINIO);
  expect(error).toBeNull();
  await salir();
});

describe("el vocabulario del edificio", () => {
  it("sin elegir la vivienda, la del país", async () => {
    await servicio.from("condominio").update({ tipo_conjunto: null, palabra_vivienda: null }).eq("id", CONDOMINIO);
    await entrarComo(ADMIN);
    const elegido = await obtenerVocabularioElegido(CONDOMINIO);
    expect(elegido.conjunto).toBeNull();
    expect(elegido.vivienda).toBeNull();
    // Las Barranqueras 246 es de Colombia, que dice «apartamento».
    expect(elegido.viviendaDelPais).toBe("apartamento");
    expect(await obtenerVocabulario(CONDOMINIO)).toEqual({ conjunto: null, vivienda: "apartamento" });
  });

  it("la administración elige y lo elegido gana al país", async () => {
    await entrarComo(ADMIN);
    await guardarVocabulario(CONDOMINIO, { conjunto: "condominio", vivienda: "departamento" });
    expect(await obtenerVocabulario(CONDOMINIO)).toEqual({ conjunto: "condominio", vivienda: "departamento" });
  });

  it("una vecina lo lee pero no lo cambia", async () => {
    await entrarComo(VECINA);
    expect(await obtenerVocabulario(CONDOMINIO)).toEqual({ conjunto: "condominio", vivienda: "departamento" });
    await expect(guardarVocabulario(CONDOMINIO, { conjunto: "edificio", vivienda: "apartamento" })).rejects.toThrow(
      /permiso/i,
    );
    const { data } = await servicio.from("condominio").select("tipo_conjunto").eq("id", CONDOMINIO).single();
    expect(data?.tipo_conjunto).toBe("condominio");
  });

  it("alguien de otro edificio no lo lee: recibe el de siempre", async () => {
    await entrarComo(AJENA);
    expect(await obtenerVocabulario(CONDOMINIO)).toEqual({ conjunto: null, vivienda: "departamento" });
    await expect(guardarVocabulario(CONDOMINIO, { conjunto: "edificio", vivienda: "apartamento" })).rejects.toThrow(
      /permiso/i,
    );
  });
});
