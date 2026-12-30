/**
 * «Agregar a Apple Wallet» (30/12/2026): el `.pkpass` firmado.
 *
 * Un ZIP con `pass.json`, los iconos, `manifest.json` (el SHA-1 de cada
 * archivo) y `signature` (PKCS #7 del manifiesto con el certificado del Pass
 * Type ID). Formato en https://developer.apple.com/documentation/walletpasses
 */
import { type Bytes, clavePrivadaRsa, desdeBase64, desdePem } from "./der.ts";
import {
  comienzoDelDia,
  diaSiguiente,
  type EstanciaDelPase,
  idDelPase,
  rotulos,
  valorDelQr,
} from "./estanciaDelPase.ts";
import { firmarDesacoplado } from "./firmaCms.ts";
import { IMAGENES_DEL_PASE } from "./imagenesDelPase.generado.ts";
import { armarZip } from "./zip.ts";

export interface AjustesApple {
  /** El Pass Type ID, `pass.com.…`. */
  passTypeId: string;
  /** El Team ID de la cuenta de Apple Developer. */
  teamId: string;
  /** El certificado del Pass Type ID, PEM. */
  certificado: string;
  /** Su clave privada, PEM (PKCS #8 o PKCS #1). */
  clave: string;
  /** El intermedio «Apple Worldwide Developer Relations» (G4), PEM. */
  intermedio: string;
}

export const TIPO_PKPASS = "application/vnd.apple.pkpass";

/**
 * Para que el pase se actualice solo: la dirección del servicio web y el
 * token con que el iPhone se presenta (`servicioApple.ts`).
 */
export interface Actualizable {
  url: string;
  token: string;
}

export async function jsonDelPase(e: EstanciaDelPase, a: AjustesApple, actualizable?: Actualizable) {
  const r = rotulos(e.idioma);
  const fecha = (iso: string) => ({
    value: comienzoDelDia(iso, e.zonaHoraria),
    dateStyle: "PKDateStyleMedium",
    ignoresTimeZone: true,
  });
  return {
    formatVersion: 1,
    passTypeIdentifier: a.passTypeId,
    teamIdentifier: a.teamId,
    serialNumber: e.serial ?? (await idDelPase(e)),
    organizationName: "Veciyo",
    description: r.descripcion(e.condominio),
    logoText: e.condominio,
    backgroundColor: "rgb(245,184,0)",
    foregroundColor: "rgb(17,24,39)",
    labelColor: "rgb(55,65,81)",
    expirationDate: comienzoDelDia(diaSiguiente(e.fechaHasta), e.zonaHoraria),
    ...(e.vigente ? {} : { voided: true }),
    ...(actualizable ? { webServiceURL: actualizable.url, authenticationToken: actualizable.token } : {}),
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: valorDelQr(e.codigo),
        messageEncoding: "iso-8859-1",
        altText: e.codigo,
      },
    ],
    generic: {
      primaryFields: [{ key: "huesped", label: r.huesped, value: e.nombre }],
      secondaryFields: [
        { key: "llegada", label: r.llegada, ...fecha(e.fechaDesde) },
        { key: "salida", label: r.salida, ...fecha(e.fechaHasta) },
      ],
      auxiliaryFields: [{ key: "vivienda", label: r.vivienda, value: e.unidad }],
      backFields: [
        { key: "codigo", label: r.codigo, value: e.codigo },
        { key: "instrucciones", label: r.instrucciones, value: r.nota },
      ],
    },
  };
}

async function sha1(bytes: Bytes): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-1", bytes));
  return [...h].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function armarPkpass(
  e: EstanciaDelPase,
  a: AjustesApple,
  momento: Date,
  actualizable?: Actualizable,
): Promise<Bytes> {
  const archivos: Record<string, Bytes> = {
    "pass.json": new TextEncoder().encode(JSON.stringify(await jsonDelPase(e, a, actualizable))),
  };
  for (const [nombre, b64] of Object.entries(IMAGENES_DEL_PASE)) archivos[nombre] = desdeBase64(b64);

  const manifiesto: Record<string, string> = {};
  for (const [nombre, contenido] of Object.entries(archivos)) manifiesto[nombre] = await sha1(contenido);
  const manifest = new TextEncoder().encode(JSON.stringify(manifiesto));

  const [certificado] = desdePem(a.certificado);
  const [intermedio] = desdePem(a.intermedio);
  if (!certificado || !intermedio) throw new Error("El certificado o el intermedio de Apple no son PEM");
  const signature = await firmarDesacoplado(manifest, {
    certificado,
    intermedio,
    clave: await clavePrivadaRsa(a.clave),
    momento,
  });

  return armarZip([
    ...Object.entries(archivos).map(([nombre, contenido]) => ({ nombre, contenido })),
    { nombre: "manifest.json", contenido: manifest },
    { nombre: "signature", contenido: signature },
  ]);
}
