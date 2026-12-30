/**
 * Lo mínimo de DER (ASN.1) para firmar un pase de Apple Wallet (30/12/2026).
 *
 * La firma del `.pkpass` es un PKCS #7 / CMS «detached» del `manifest.json`.
 * Se arma aquí con Web Crypto en lugar de traer `node-forge`: así corre igual
 * en Deno (la función) y en Node (las pruebas), sin dependencias nuevas.
 */

export type Bytes = Uint8Array<ArrayBuffer>;

export const TAG = {
  integer: 0x02,
  octetString: 0x04,
  null: 0x05,
  oid: 0x06,
  utf8String: 0x0c,
  utcTime: 0x17,
  sequence: 0x30,
  set: 0x31,
} as const;

export function unir(...partes: Bytes[]): Bytes {
  const total = partes.reduce((n, p) => n + p.length, 0);
  const salida = new Uint8Array(total);
  let i = 0;
  for (const p of partes) {
    salida.set(p, i);
    i += p.length;
  }
  return salida;
}

function largo(n: number): Bytes {
  if (n < 0x80) return Uint8Array.of(n);
  const bytes: number[] = [];
  for (let resto = n; resto > 0; resto = Math.floor(resto / 256)) bytes.unshift(resto % 256);
  return Uint8Array.of(0x80 | bytes.length, ...bytes);
}

export function tlv(tag: number, ...contenido: Bytes[]): Bytes {
  const cuerpo = unir(...contenido);
  return unir(Uint8Array.of(tag), largo(cuerpo.length), cuerpo);
}

export const secuencia = (...c: Bytes[]) => tlv(TAG.sequence, ...c);

/** Un SET OF en DER va ordenado por sus elementos codificados. */
export function conjunto(...elementos: Bytes[]): Bytes {
  const ordenados = [...elementos].sort(compararBytes);
  return tlv(TAG.set, ...ordenados);
}

function compararBytes(a: Bytes, b: Bytes): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
}

export const explicito = (n: number, ...c: Bytes[]) => tlv(0xa0 | n, ...c);

export function entero(n: number): Bytes {
  const bytes: number[] = [];
  let resto = n;
  do {
    bytes.unshift(resto % 256);
    resto = Math.floor(resto / 256);
  } while (resto > 0);
  if (bytes[0] & 0x80) bytes.unshift(0);
  return tlv(TAG.integer, Uint8Array.from(bytes));
}

/** Un INTEGER a partir de sus bytes sin signo (números de serie). */
export function enteroDeBytes(bytes: Bytes): Bytes {
  let i = 0;
  while (i < bytes.length - 1 && bytes[i] === 0) i++;
  const limpio = bytes.slice(i);
  return tlv(TAG.integer, limpio[0] & 0x80 ? unir(Uint8Array.of(0), limpio) : limpio);
}

export function oid(texto: string): Bytes {
  const n = texto.split(".").map(Number);
  const bytes: number[] = [40 * n[0] + n[1]];
  for (const valor of n.slice(2)) {
    const trozo: number[] = [];
    let resto = valor;
    do {
      trozo.unshift(resto & 0x7f);
      resto = Math.floor(resto / 128);
    } while (resto > 0);
    for (let i = 0; i < trozo.length - 1; i++) trozo[i] |= 0x80;
    bytes.push(...trozo);
  }
  return tlv(TAG.oid, Uint8Array.from(bytes));
}

export const nulo = () => Uint8Array.of(TAG.null, 0);
export const octetos = (b: Bytes) => tlv(TAG.octetString, b);
export const utf8 = (s: string) => tlv(TAG.utf8String, new TextEncoder().encode(s));

/** UTCTime `AAMMDDHHMMSSZ`: vale para fechas entre 1950 y 2049. */
export function horaUtc(fecha: Date): Bytes {
  const d = (n: number) => String(n).padStart(2, "0");
  const texto =
    d(fecha.getUTCFullYear() % 100) +
    d(fecha.getUTCMonth() + 1) +
    d(fecha.getUTCDate()) +
    d(fecha.getUTCHours()) +
    d(fecha.getUTCMinutes()) +
    d(fecha.getUTCSeconds()) +
    "Z";
  return tlv(TAG.utcTime, new TextEncoder().encode(texto));
}

export interface Nodo {
  tag: number;
  /** Desde la etiqueta hasta el final del valor: el nodo tal cual. */
  crudo: Bytes;
  valor: Bytes;
}

/** Lee el nodo que empieza en `desde`. */
export function leerNodo(bytes: Bytes, desde = 0): Nodo {
  const tag = bytes[desde];
  let i = desde + 1;
  let n = bytes[i++];
  if (n & 0x80) {
    const cuantos = n & 0x7f;
    n = 0;
    for (let k = 0; k < cuantos; k++) n = n * 256 + bytes[i++];
  }
  if (i + n > bytes.length) throw new Error("DER incompleto");
  return { tag, crudo: bytes.slice(desde, i + n), valor: bytes.slice(i, i + n) };
}

/** Los hijos de un nodo construido (SEQUENCE, SET, [n]). */
export function hijos(nodo: Nodo): Nodo[] {
  const lista: Nodo[] = [];
  for (let i = 0; i < nodo.valor.length; ) {
    const hijo = leerNodo(nodo.valor, i);
    lista.push(hijo);
    i += hijo.crudo.length;
  }
  return lista;
}

/** El contenido en DER de un PEM (o de varios: devuelve todos los bloques). */
export function desdePem(pem: string): Bytes[] {
  const texto = pem.replace(/\\n/g, "\n");
  const bloques = [...texto.matchAll(/-----BEGIN [^-]+-----([\s\S]*?)-----END [^-]+-----/g)];
  return bloques.map((b) => desdeBase64(b[1].replace(/\s+/g, "")));
}

export function desdeBase64(b64: string): Bytes {
  const binario = atob(b64);
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

export function aBase64(bytes: Bytes): string {
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

export const aBase64Url = (bytes: Bytes) =>
  aBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function desdeBase64Url(texto: string): Bytes {
  const b64 = texto.replace(/-/g, "+").replace(/_/g, "/");
  return desdeBase64(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
}

const RSA = "1.2.840.113549.1.1.1";

/**
 * La clave privada RSA en PKCS #8, que es lo que entiende Web Crypto. Acepta
 * también PKCS #1 (`BEGIN RSA PRIVATE KEY`), que es lo que sale de algunos
 * `openssl pkcs12` al exportar el certificado de Apple.
 */
export async function clavePrivadaRsa(pem: string): Promise<CryptoKey> {
  const [der] = desdePem(pem);
  if (!der) throw new Error("La clave privada no es un PEM");
  const pkcs8 = /BEGIN RSA PRIVATE KEY/.test(pem)
    ? secuencia(entero(0), secuencia(oid(RSA), nulo()), octetos(der))
    : der;
  return await crypto.subtle.importKey(
    "pkcs8",
    pkcs8,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}
