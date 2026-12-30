/**
 * «Agregar a Google Wallet» (30/12/2026): un pase genérico dentro de un JWT
 * firmado con la cuenta de servicio, como en
 * https://developers.google.com/wallet/generic/use-cases/jwt
 *
 *   https://pay.google.com/gp/v/save/<jwt>
 *
 * La clase (`genericClasses`) va dentro del JWT con solo su id: Google la
 * crea al guardar el primer pase, así que no hace falta llamar a la API antes.
 * Google da 1800 caracteres como largo seguro del JWT; el pase se mantiene
 * corto para no pasarse (lo comprueba la prueba): por eso no lleva las
 * instrucciones de la portería (sí van al dorso del pase de Apple), ni el
 * rótulo «Huésped», y los módulos de texto tienen ids de una letra.
 *
 * Después de guardado, el pase se cambia con la API REST
 * (`genericObject.patch`): fechas, vivienda, nombre o `state: EXPIRED` si la
 * estancia se cancela. https://developers.google.com/wallet/reference/rest/v1/genericobject/patch
 */
import { aBase64Url, clavePrivadaRsa } from "./der.ts";
import {
  comienzoDelDia,
  diaSiguiente,
  type EstanciaDelPase,
  fechaCorta,
  idDelPase,
  rotulos,
  valorDelQr,
} from "./estanciaDelPase.ts";
import type { Pedir } from "./pedir.ts";

export interface AjustesGoogle {
  /** El «Issuer ID» de la consola de Google Wallet. */
  emisorId: string;
  /** `client_email` de la cuenta de servicio. */
  correoCuenta: string;
  /** `private_key` de la cuenta de servicio (PEM, PKCS #8). */
  clavePrivada: string;
  /** Un PNG público para el logo del pase, si se quiere. */
  logoUrl?: string;
}

export const LARGO_SEGURO_DEL_JWT = 1800;
const COLOR_DE_MARCA = "#F5B800";
const SUFIJO_DE_CLASE = "veciyo_estancia";

const texto = (value: string, idioma: string) => ({ defaultValue: { language: idioma, value } });

export async function objetoGoogle(e: EstanciaDelPase, a: AjustesGoogle) {
  const r = rotulos(e.idioma);
  const id = (e.serial ?? (await idDelPase(e))).replace(/[^A-Za-z0-9._-]/g, "");
  return {
    id: `${a.emisorId}.${id}`,
    classId: `${a.emisorId}.${SUFIJO_DE_CLASE}`,
    // ACTIVE es lo que Google pone si no se dice: así el JWT no crece.
    ...(e.vigente ? {} : { state: "EXPIRED" }),
    cardTitle: texto(e.condominio, e.idioma),
    header: texto(e.nombre, e.idioma),
    hexBackgroundColor: COLOR_DE_MARCA,
    ...(a.logoUrl ? { logo: { sourceUri: { uri: a.logoUrl } } } : {}),
    barcode: { type: "QR_CODE", value: valorDelQr(e.codigo), alternateText: e.codigo },
    validTimeInterval: {
      start: { date: comienzoDelDia(e.fechaDesde, e.zonaHoraria) },
      end: { date: comienzoDelDia(diaSiguiente(e.fechaHasta), e.zonaHoraria) },
    },
    textModulesData: [
      { id: "l", header: r.llegada, body: fechaCorta(e.fechaDesde) },
      { id: "s", header: r.salida, body: fechaCorta(e.fechaHasta) },
      { id: "v", header: r.vivienda, body: e.unidad },
    ],
  };
}

export async function firmarJwtRs256(carga: object, clavePem: string): Promise<string> {
  const codificar = (o: object) => aBase64Url(new TextEncoder().encode(JSON.stringify(o)));
  const cuerpo = `${codificar({ alg: "RS256", typ: "JWT" })}.${codificar(carga)}`;
  const firma = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    await clavePrivadaRsa(clavePem),
    new TextEncoder().encode(cuerpo),
  );
  return `${cuerpo}.${aBase64Url(new Uint8Array(firma))}`;
}

export async function enlaceGoogle(e: EstanciaDelPase, a: AjustesGoogle, ahoraMs: number): Promise<string> {
  const jwt = await firmarJwtRs256(
    {
      iss: a.correoCuenta,
      aud: "google",
      typ: "savetowallet",
      iat: Math.floor(ahoraMs / 1000),
      payload: {
        genericClasses: [{ id: `${a.emisorId}.${SUFIJO_DE_CLASE}` }],
        genericObjects: [await objetoGoogle(e, a)],
      },
    },
    a.clavePrivada,
  );
  return `https://pay.google.com/gp/v/save/${jwt}`;
}

const ALCANCE = "https://www.googleapis.com/auth/wallet_object.issuer";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

/**
 * Un token de acceso de la cuenta de servicio (OAuth 2.0 «JWT bearer»), para
 * cambiar un pase ya guardado con la API de Google Wallet.
 */
export async function tokenDeAccesoGoogle(a: AjustesGoogle, ahoraMs: number, pedir: Pedir): Promise<string> {
  const iat = Math.floor(ahoraMs / 1000);
  const afirmacion = await firmarJwtRs256(
    { iss: a.correoCuenta, scope: ALCANCE, aud: TOKEN_URL, iat, exp: iat + 3600 },
    a.clavePrivada,
  );
  const respuesta = await pedir(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: afirmacion,
    }).toString(),
  });
  const cuerpo = (await respuesta.json().catch(() => ({}))) as { access_token?: unknown; error_description?: unknown };
  if (!respuesta.ok || typeof cuerpo.access_token !== "string") {
    throw new Error(`Google no dio el token: ${respuesta.status} ${String(cuerpo.error_description ?? "")}`.trim());
  }
  return cuerpo.access_token;
}

/**
 * Cambia el pase ya guardado (fechas, vivienda, nombre, o lo da por vencido)
 * con `genericObject.patch`. Si nadie lo llegó a guardar, Google no lo tiene:
 * no hay nada que cambiar.
 */
export async function actualizarEnGoogle(
  e: EstanciaDelPase,
  a: AjustesGoogle,
  token: string,
  pedir: Pedir,
): Promise<"actualizado" | "sin_guardar"> {
  const objeto = await objetoGoogle(e, a);
  const respuesta = await pedir(
    `https://walletobjects.googleapis.com/walletobjects/v1/genericObject/${encodeURIComponent(objeto.id)}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      // Al anular se dice ACTIVE→EXPIRED; al reactivar hay que decirlo también.
      body: JSON.stringify({ ...objeto, state: e.vigente ? "ACTIVE" : "EXPIRED" }),
    },
  );
  if (respuesta.status === 404) return "sin_guardar";
  if (!respuesta.ok) throw new Error(`Google respondió ${respuesta.status}: ${await respuesta.text()}`);
  return "actualizado";
}
