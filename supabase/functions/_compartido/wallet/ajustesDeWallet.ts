/**
 * Qué Wallet está encendido, leído de los secretos de las funciones
 * (30/12/2026). Si falta cualquier pieza de uno, ese queda apagado y la app y
 * la web esconden su botón: el caso normal hasta que el cliente tenga sus
 * cuentas de emisor.
 *
 *   WALLET_FIRMA_SECRETO           los dos: cifra la llave de los enlaces
 *   WALLET_GOOGLE_EMISOR_ID        Issuer ID de la consola de Google Wallet
 *   WALLET_GOOGLE_CUENTA_SERVICIO  el JSON de la clave de la cuenta de servicio
 *   WALLET_GOOGLE_LOGO_URL         opcional: PNG público para el logo
 *   WALLET_APPLE_PASS_TYPE_ID      pass.com.…
 *   WALLET_APPLE_TEAM_ID           Team ID de Apple Developer
 *   WALLET_APPLE_CERTIFICADO       certificado del Pass Type ID (PEM)
 *   WALLET_APPLE_CLAVE             su clave privada (PEM, sin contraseña)
 *   WALLET_APPLE_WWDR              intermedio WWDR G4 de Apple (PEM)
 */
import type { AjustesApple } from "./paseApple.ts";
import type { AjustesGoogle } from "./paseGoogle.ts";

export interface AjustesDeWallet {
  secreto: string | null;
  google: AjustesGoogle | null;
  apple: AjustesApple | null;
}

export type LeerVariable = (nombre: string) => string | undefined;

function cuentaDeServicio(json: string | undefined): { correo: string; clave: string } | null {
  if (!json) return null;
  try {
    const d = JSON.parse(json) as { client_email?: unknown; private_key?: unknown };
    if (typeof d.client_email !== "string" || typeof d.private_key !== "string") return null;
    return { correo: d.client_email, clave: d.private_key };
  } catch {
    return null;
  }
}

export function leerAjustesDeWallet(leer: LeerVariable): AjustesDeWallet {
  const v = (n: string) => leer(n)?.trim() || undefined;
  const secreto = v("WALLET_FIRMA_SECRETO") ?? null;

  const cuenta = cuentaDeServicio(v("WALLET_GOOGLE_CUENTA_SERVICIO"));
  const emisorId = v("WALLET_GOOGLE_EMISOR_ID");
  const google: AjustesGoogle | null =
    secreto && cuenta && emisorId && /^\d+$/.test(emisorId)
      ? { emisorId, correoCuenta: cuenta.correo, clavePrivada: cuenta.clave, logoUrl: v("WALLET_GOOGLE_LOGO_URL") }
      : null;

  const passTypeId = v("WALLET_APPLE_PASS_TYPE_ID");
  const teamId = v("WALLET_APPLE_TEAM_ID");
  const certificado = v("WALLET_APPLE_CERTIFICADO");
  const clave = v("WALLET_APPLE_CLAVE");
  const intermedio = v("WALLET_APPLE_WWDR");
  const apple: AjustesApple | null =
    secreto && passTypeId && teamId && certificado && clave && intermedio
      ? { passTypeId, teamId, certificado, clave, intermedio }
      : null;

  return { secreto, google, apple };
}
