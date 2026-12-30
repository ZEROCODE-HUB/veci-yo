/**
 * La llave para pedir el pase de Wallet sin sesión (30/12/2026).
 *
 * El QR solo lleva el código de la estancia, y el código no basta para pedir
 * el pase: el pase lleva además el nombre del huésped, y cualquiera que haya
 * visto una foto del QR tendría el código. Así que el enlace del correo y el
 * de la app llevan esta llave: el código y el nombre **cifrados** (AES-GCM)
 * con `WALLET_FIRMA_SECRETO`. Cifrados y no solo firmados para que el nombre
 * no quede a la vista en la dirección ni en los registros del servidor.
 *
 * La llave no basta sola: la función comprueba además en la base que la
 * estancia de ese código siga vigente.
 */
import { aBase64Url, desdeBase64Url, unir } from "./der.ts";

export interface ContenidoDeLaLlave {
  /** `visita.codigo_acceso`. */
  codigo: string;
  /** El nombre de la persona que va en el pase. */
  nombre: string;
  /** Idioma de los rótulos del pase. */
  idioma: string;
  /** Hasta cuándo vale (milisegundos), o nada si vale lo que la estancia. */
  vence?: number;
}

async function llave(secreto: string): Promise<CryptoKey> {
  const bruto = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`veciyo-wallet:${secreto}`),
  );
  return await crypto.subtle.importKey("raw", bruto, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function cerrarLlave(secreto: string, c: ContenidoDeLaLlave): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = new TextEncoder().encode(
    JSON.stringify({ c: c.codigo, n: c.nombre, l: c.idioma, ...(c.vence ? { e: c.vence } : {}) }),
  );
  const cifrado = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await llave(secreto), datos),
  );
  return aBase64Url(unir(iv, cifrado));
}

/**
 * El enlace `/qr/:codigo` del correo de ingreso aprobado con su llave
 * (`?pase=…`), para que la web ofrezca Wallet. Sin secreto, el enlace de
 * siempre.
 */
export async function enlaceConPaseDeWallet(
  enlace: string,
  nombre: string,
  secreto: string | undefined,
): Promise<string> {
  const codigo = /\/qr\/([A-F0-9]{8,32})$/i.exec(enlace)?.[1];
  if (!secreto || !codigo || !nombre.trim()) return enlace;
  const llave = await cerrarLlave(secreto, { codigo: codigo.toUpperCase(), nombre: nombre.trim(), idioma: "es" });
  return `${enlace}?pase=${llave}`;
}

/** El contenido, o `null` si la llave no es nuestra, está alterada o venció. */
export async function abrirLlave(
  secreto: string,
  texto: string,
  ahoraMs: number,
): Promise<ContenidoDeLaLlave | null> {
  if (!/^[A-Za-z0-9_-]{40,600}$/.test(texto)) return null;
  try {
    const bytes = desdeBase64Url(texto);
    const claro = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12) },
      await llave(secreto),
      bytes.slice(12),
    );
    const d = JSON.parse(new TextDecoder().decode(claro)) as {
      c?: unknown;
      n?: unknown;
      l?: unknown;
      e?: unknown;
    };
    if (typeof d.c !== "string" || typeof d.n !== "string") return null;
    const vence = typeof d.e === "number" ? d.e : undefined;
    if (vence !== undefined && vence < ahoraMs) return null;
    return { codigo: d.c, nombre: d.n, idioma: typeof d.l === "string" ? d.l : "es", vence };
  } catch {
    return null;
  }
}
