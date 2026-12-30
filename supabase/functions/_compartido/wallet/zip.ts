/**
 * Un ZIP sin compresión (método «stored»), que es todo lo que necesita un
 * `.pkpass`: un puñado de archivos pequeños. Formato: APPNOTE de PKWARE,
 * secciones 4.3.7 (cabecera local), 4.3.12 (directorio) y 4.3.16 (final).
 */
import { type Bytes, unir } from "./der.ts";

const TABLA = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Bytes): number {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLA[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function campos(...valores: [number, 2 | 4][]): Bytes {
  const salida = new Uint8Array(valores.reduce((n, [, t]) => n + t, 0));
  const vista = new DataView(salida.buffer);
  let i = 0;
  for (const [v, t] of valores) {
    if (t === 2) vista.setUint16(i, v, true);
    else vista.setUint32(i, v, true);
    i += t;
  }
  return salida;
}

export interface ArchivoDelZip {
  nombre: string;
  contenido: Bytes;
}

/** Fecha y hora DOS fijas (01/01/2026 00:00): el pase no depende de cuándo se armó. */
const HORA_DOS = 0;
const FECHA_DOS = ((2026 - 1980) << 9) | (1 << 5) | 1;

export function armarZip(archivos: ArchivoDelZip[]): Bytes {
  const locales: Bytes[] = [];
  const directorio: Bytes[] = [];
  let desplazamiento = 0;
  for (const a of archivos) {
    const nombre = new TextEncoder().encode(a.nombre);
    const crc = crc32(a.contenido);
    const n = a.contenido.length;
    const local = unir(
      campos([0x04034b50, 4], [20, 2], [0x0800, 2], [0, 2], [HORA_DOS, 2], [FECHA_DOS, 2],
        [crc, 4], [n, 4], [n, 4], [nombre.length, 2], [0, 2]),
      nombre,
      a.contenido,
    );
    directorio.push(unir(
      campos([0x02014b50, 4], [20, 2], [20, 2], [0x0800, 2], [0, 2], [HORA_DOS, 2], [FECHA_DOS, 2],
        [crc, 4], [n, 4], [n, 4], [nombre.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4],
        [desplazamiento, 4]),
      nombre,
    ));
    locales.push(local);
    desplazamiento += local.length;
  }
  const central = unir(...directorio);
  const fin = campos([0x06054b50, 4], [0, 2], [0, 2], [archivos.length, 2], [archivos.length, 2],
    [central.length, 4], [desplazamiento, 4], [0, 2]);
  return unir(...locales, central, fin);
}
