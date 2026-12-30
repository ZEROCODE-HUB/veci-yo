import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CLAVE, CLAVE_SERVICIO, CONDOMINIO, CUENTA, entrar, type Sesion, URL } from "./apoyo";

/**
 * Los pases de Wallet emitidos y los iPhones donde están (30/12/2026,
 * `20261230100000_pases_de_wallet_actualizables.sql`).
 *
 * Son de la función `pase-wallet` y de nadie más: dicen en qué teléfonos
 * guardó alguien su QR de entrada y con qué token se le avisa. RLS encendida y
 * sin políticas, y sin permisos para `authenticated`.
 *
 * Se comprueba con la administración del edificio --quien más ve-- y con la
 * vecina, pidiendo **la fila que existe**: el negativo va con su control
 * positivo, que la clave de servicio sí la lee.
 */

const servicio = (ruta: string, init: RequestInit = {}) =>
  fetch(`${URL}/rest/v1/${ruta}`, {
    ...init,
    headers: {
      apikey: CLAVE_SERVICIO,
      Authorization: `Bearer ${CLAVE_SERVICIO}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
  });

const comoPersona = (sesion: Sesion, ruta: string, init: RequestInit = {}) =>
  fetch(`${URL}/rest/v1/${ruta}`, {
    ...init,
    headers: {
      apikey: CLAVE,
      Authorization: `Bearer ${sesion.token}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
  });

let administradora: Sesion;
let vecina: Sesion;
let paseId: string | null = null;
let dispositivoId: string | null = null;

beforeAll(async () => {
  [administradora, vecina] = await Promise.all([entrar(CUENTA.admin), entrar(CUENTA.vecino)]);

  const visitas = await servicio(
    `visita?select=id&condominio_id=eq.${CONDOMINIO}&tipo=eq.huesped_temporal&limit=1`,
  ).then((r) => r.json() as Promise<{ id: string }[]>);
  expect(visitas.length, "hace falta una estancia de huésped en el edificio de prueba").toBe(1);

  const serie = `PRUEBA-${crypto.randomUUID()}`;
  const pase = await servicio("pase_wallet", {
    method: "POST",
    body: JSON.stringify({
      condominio_id: CONDOMINIO,
      visita_id: visitas[0].id,
      plataforma: "apple",
      serie,
      nombre: "[prueba] Huésped de Wallet",
    }),
  });
  expect(pase.status).toBe(201);
  paseId = ((await pase.json()) as { id: string }[])[0].id;

  const iphone = await servicio("dispositivo_wallet", {
    method: "POST",
    body: JSON.stringify({ pase_id: paseId, dispositivo: "prueba-iphone", push_token: "ab".repeat(32) }),
  });
  expect(iphone.status).toBe(201);
  dispositivoId = ((await iphone.json()) as { id: string }[])[0].id;
});

afterAll(async () => {
  if (paseId) {
    const r = await servicio(`pase_wallet?id=eq.${paseId}`, { method: "DELETE" });
    expect(r.ok).toBe(true);
    const quedan = await servicio(`dispositivo_wallet?id=eq.${dispositivoId}&select=id`).then((x) => x.json());
    expect(quedan).toEqual([]);
  }
});

describe("los pases de Wallet no se leen ni se escriben con sesión", () => {
  it("la clave de servicio sí los ve (control positivo)", async () => {
    const pases = await servicio(`pase_wallet?id=eq.${paseId}&select=id`).then((r) => r.json());
    expect(pases).toEqual([{ id: paseId }]);
    const iphones = await servicio(`dispositivo_wallet?id=eq.${dispositivoId}&select=id,push_token`).then((r) => r.json());
    expect(iphones).toHaveLength(1);
  });

  for (const [quien, sesion] of [
    ["la administración", () => administradora],
    ["la vecina", () => vecina],
  ] as const) {
    it(`${quien} no lee el pase ni los iPhones`, async () => {
      for (const ruta of [`pase_wallet?id=eq.${paseId}`, `dispositivo_wallet?id=eq.${dispositivoId}`]) {
        const r = await comoPersona(sesion(), ruta);
        expect(r.status).toBe(403);
        expect(((await r.json()) as { message?: string }).message ?? "").toMatch(/permission denied/i);
      }
    });

    it(`${quien} no apunta un iPhone ni cambia un pase`, async () => {
      const alta = await comoPersona(sesion(), "dispositivo_wallet", {
        method: "POST",
        body: JSON.stringify({ pase_id: paseId, dispositivo: "intruso", push_token: "cd".repeat(32) }),
      });
      expect(alta.status).toBe(403);
      const cambio = await comoPersona(sesion(), `pase_wallet?id=eq.${paseId}`, {
        method: "PATCH",
        body: JSON.stringify({ nombre: "[prueba] otro" }),
      });
      expect(cambio.status).toBe(403);
      const fila = await servicio(`pase_wallet?id=eq.${paseId}&select=nombre`).then((r) => r.json());
      expect(fila).toEqual([{ nombre: "[prueba] Huésped de Wallet" }]);
    });
  }
});
