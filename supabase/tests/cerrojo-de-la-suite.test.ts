import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { soltarCerrojo, tomarCerrojo, type Dueno } from "./cerrojo-de-la-suite";

/*
  Va contra un archivo propio en la carpeta temporal, nunca contra
  `RUTA_DEL_CERROJO`: esa la tiene tomada la corrida que ejecuta este archivo.
*/
const ruta = join(tmpdir(), `veciyo-cerrojo-prueba-${process.pid}.cerrojo`);

/** El proceso padre vive mientras corre la prueba; un pid así de alto no existe. */
const VIVO = process.ppid;
const MUERTO = 2_147_000_000;

function dueno(pid: number, desde = new Date().toISOString()): Dueno {
  return { pid, suite: "prueba", carpeta: "aqui", desde };
}

function quienLoTiene(): number {
  return (JSON.parse(readFileSync(ruta, "utf-8")) as Dueno).pid;
}

afterEach(() => rmSync(ruta, { force: true }));

describe("cerrojo del edificio de pruebas", () => {
  it("se toma cuando está libre", () => {
    tomarCerrojo(ruta, dueno(process.pid));
    expect(quienLoTiene()).toBe(process.pid);
  });

  it("no se toma mientras otra corrida viva lo tiene, y dice cuál", () => {
    writeFileSync(ruta, JSON.stringify(dueno(VIVO)));
    expect(() => tomarCerrojo(ruta, dueno(process.pid))).toThrow(/Ya hay una corrida.*prueba \(pid/);
    expect(quienLoTiene()).toBe(VIVO);
  });

  it("se toma si quien lo tenía ya no vive (corrida cortada)", () => {
    writeFileSync(ruta, JSON.stringify(dueno(MUERTO)));
    tomarCerrojo(ruta, dueno(process.pid));
    expect(quienLoTiene()).toBe(process.pid);
  });

  it("se toma si lleva más de una hora, aunque el pid exista", () => {
    const haceDosHoras = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    writeFileSync(ruta, JSON.stringify(dueno(VIVO, haceDosHoras)));
    tomarCerrojo(ruta, dueno(process.pid));
    expect(quienLoTiene()).toBe(process.pid);
  });

  it("se toma si el archivo está roto", () => {
    writeFileSync(ruta, "{a medias");
    tomarCerrojo(ruta, dueno(process.pid));
    expect(quienLoTiene()).toBe(process.pid);
  });

  it("al soltar, no borra el de otra corrida; el propio sí", () => {
    writeFileSync(ruta, JSON.stringify(dueno(VIVO)));
    soltarCerrojo(ruta, process.pid);
    expect(existsSync(ruta)).toBe(true);

    soltarCerrojo(ruta, VIVO);
    expect(existsSync(ruta)).toBe(false);
  });
});
