import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Una sola corrida contra el edificio de pruebas a la vez.
 *
 * El 04/12/2026, entre las 08:56 y las 09:09, tres sesiones lanzaron
 * `test:rls` (a veces con un solo archivo) sobre «Las Barranqueras 246» al
 * mismo tiempo. Cada corrida crea las personas de prueba al empezar y las
 * borra al terminar (`personas-de-prueba.ts`), así que el cierre de una se
 * llevó a los huéspedes, a la residente y a la inquilina líder mientras otra
 * seguía corriendo y una tercera recorría al huésped en el navegador. Se vio
 * como «desaparecieron las membresías que no son de propietario».
 *
 * El cerrojo es un archivo en la carpeta temporal del equipo, que comparten
 * todos los worktrees. Se crea con `wx`, que falla si ya existe: no hay hueco
 * entre mirar y tomar. Si el proceso que lo tiene ya no vive --una corrida
 * cortada no llega a su cierre--, el cerrojo se da por abandonado y se toma.
 */
export const RUTA_DEL_CERROJO = join(tmpdir(), "veciyo-edificio-de-pruebas.cerrojo");

/** Más que la corrida más larga (~11 min de `test:rls`, ~10 de `test:e2e`). */
const VENCE_EN_MS = 60 * 60 * 1000;

export interface Dueno {
  pid: number;
  suite: string;
  carpeta: string;
  desde: string;
}

function vive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function leer(ruta: string): Dueno | null {
  try {
    return JSON.parse(readFileSync(ruta, "utf-8")) as Dueno;
  } catch {
    return null;
  }
}

function abandonado(dueno: Dueno | null, ahoraMs: number): boolean {
  if (!dueno) return true;
  return !vive(dueno.pid) || ahoraMs - Date.parse(dueno.desde) > VENCE_EN_MS;
}

/** Toma el cerrojo o lanza diciendo quién lo tiene. */
export function tomarCerrojo(ruta: string, yo: Dueno, ahoraMs = Date.now()): void {
  for (let intento = 0; intento < 2; intento += 1) {
    try {
      writeFileSync(ruta, JSON.stringify(yo), { flag: "wx" });
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    const otro = leer(ruta);
    if (!abandonado(otro, ahoraMs)) {
      throw new Error(
        `Ya hay una corrida contra el edificio de pruebas: ${otro?.suite} (pid ${otro?.pid}, ` +
          `${otro?.carpeta}, desde ${otro?.desde}). Espera a que termine; si se cortó y el ` +
          `proceso sigue vivo, páralo. Cerrojo: ${ruta}`,
      );
    }
    unlinkSync(ruta);
  }
  throw new Error(`No se pudo tomar el cerrojo ${ruta}: otra corrida lo tomó a la vez.`);
}

/** Lo suelta solo si es suyo: nunca borra el de otra corrida. */
export function soltarCerrojo(ruta: string, pid: number): void {
  if (leer(ruta)?.pid !== pid) return;
  unlinkSync(ruta);
}

export function cerrojoPara(suite: string) {
  return {
    setup() {
      tomarCerrojo(RUTA_DEL_CERROJO, {
        pid: process.pid,
        suite,
        carpeta: process.cwd(),
        desde: new Date().toISOString(),
      });
      /*
        Si otro cierre revienta antes (pasó el 04/12/2026 con la limpieza),
        vitest no llega a este `teardown`: se suelta igual al salir.
      */
      process.once("exit", () => soltarCerrojo(RUTA_DEL_CERROJO, process.pid));
    },
    teardown() {
      soltarCerrojo(RUTA_DEL_CERROJO, process.pid);
    },
  };
}

const deLaSuite = cerrojoPara("test:rls");

export const setup = deLaSuite.setup;
export const teardown = deLaSuite.teardown;
