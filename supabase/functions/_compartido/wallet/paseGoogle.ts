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
  const id = (await idDelPase(e)).replace(/[^A-Za-z0-9._-]/g, "");
  return {
    id: `${a.emisorId}.${id}`,
    classId: `${a.emisorId}.${SUFIJO_DE_CLASE}`,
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
