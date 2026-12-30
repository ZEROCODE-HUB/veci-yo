/**
 * El servicio web con que Apple Wallet mantiene al día un pase guardado
 * (30/12/2026). https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes
 *
 * El iPhone llama a `<webServiceURL>/v1/...`:
 *
 *   POST   /v1/devices/{dispositivo}/registrations/{passTypeId}/{serie}  → se apunta (pushToken)
 *   DELETE /v1/devices/{dispositivo}/registrations/{passTypeId}/{serie}  → se borra
 *   GET    /v1/devices/{dispositivo}/registrations/{passTypeId}?passesUpdatedSince=…
 *                                                                      → qué pases cambiaron
 *   GET    /v1/passes/{passTypeId}/{serie}                              → el pase nuevo
 *   POST   /v1/log                                                      → sus errores
 *
 * Cuando algo cambia, el servidor manda a cada iPhone apuntado un aviso
 * vacío por APNs, firmado con el MISMO certificado del Pass Type ID. Solo
 * funciona contra el APNs de producción.
 */
import { aBase64Url } from "./der.ts";
import type { Pedir } from "./pedir.ts";

export type RutaDeApple =
  | { tipo: "registrar" | "baja"; dispositivo: string; passTypeId: string; serie: string }
  | { tipo: "cambiados"; dispositivo: string; passTypeId: string }
  | { tipo: "pase"; passTypeId: string; serie: string }
  | { tipo: "log" };

const SEGMENTO = "([A-Za-z0-9._-]{1,200})";
const REGISTRO = new RegExp(`/v1/devices/${SEGMENTO}/registrations/${SEGMENTO}/${SEGMENTO}$`);
const CAMBIADOS = new RegExp(`/v1/devices/${SEGMENTO}/registrations/${SEGMENTO}$`);
const PASE = new RegExp(`/v1/passes/${SEGMENTO}/${SEGMENTO}$`);

/**
 * Qué pide el iPhone. Se mira el final de la ruta: Supabase entrega la
 * función con su nombre delante (`/pase-wallet/v1/...`) y así da igual.
 */
export function rutaDeApple(metodo: string, ruta: string): RutaDeApple | null {
  const limpia = ruta.replace(/\/+$/, "");
  const registro = REGISTRO.exec(limpia);
  if (registro && (metodo === "POST" || metodo === "DELETE")) {
    const [, dispositivo, passTypeId, serie] = registro;
    return { tipo: metodo === "POST" ? "registrar" : "baja", dispositivo, passTypeId, serie };
  }
  const cambiados = CAMBIADOS.exec(limpia);
  if (cambiados && metodo === "GET") return { tipo: "cambiados", dispositivo: cambiados[1], passTypeId: cambiados[2] };
  const pase = PASE.exec(limpia);
  if (pase && metodo === "GET") return { tipo: "pase", passTypeId: pase[1], serie: pase[2] };
  if (/\/v1\/log$/.test(limpia) && metodo === "POST") return { tipo: "log" };
  return null;
}

/**
 * El `authenticationToken` del pase. Se deriva del secreto y la serie en vez
 * de guardarlo: no hay tabla de tokens que se pueda filtrar, y no cambia
 * nunca (Apple no deja cambiarlo en una actualización).
 */
export async function tokenDelPase(secreto: string, serie: string): Promise<string> {
  const clave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`veciyo-wallet-apple:${secreto}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const firma = await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(serie));
  return aBase64Url(new Uint8Array(firma));
}

/** El token de `Authorization: ApplePass <token>`, o null. */
export function tokenDeLaCabecera(cabecera: string | null): string | null {
  const m = /^ApplePass\s+(\S+)$/.exec(cabecera ?? "");
  return m ? m[1] : null;
}

/** Compara sin cortar en la primera letra distinta. */
export function mismoTexto(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let distinto = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) distinto |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return distinto === 0;
}

export async function tokenValido(secreto: string, serie: string, cabecera: string | null): Promise<boolean> {
  const token = tokenDeLaCabecera(cabecera);
  return token !== null && mismoTexto(token, await tokenDelPase(secreto, serie));
}

/**
 * La marca `lastUpdated`: milisegundos del cambio más reciente. El iPhone la
 * devuelve tal cual en `passesUpdatedSince`.
 */
export function marcaDeCambio(ms: number): string {
  return String(Math.floor(ms));
}

/** Desde cuándo pregunta el iPhone; sin marca (o ilegible), desde siempre. */
export function desdeLaMarca(marca: string | null): string | null {
  if (!marca || !/^\d{1,15}$/.test(marca)) return null;
  return new Date(Number(marca) + 1).toISOString();
}

export type ResultadoDelAviso = "enviado" | "token_invalido";

/**
 * El aviso de «tu pase cambió» a un iPhone. El cuerpo es un JSON vacío y el
 * tema, el Pass Type ID. `pedir` tiene que ir con el certificado del Pass Type
 * ID (TLS de cliente): eso lo pone quien la llama.
 */
export async function avisarAlIphone(
  pushToken: string,
  passTypeId: string,
  pedir: Pedir,
): Promise<ResultadoDelAviso> {
  if (!/^[0-9a-fA-F]{16,200}$/.test(pushToken)) return "token_invalido";
  const respuesta = await pedir(`https://api.push.apple.com/3/device/${pushToken}`, {
    method: "POST",
    headers: { "apns-topic": passTypeId, "Content-Type": "application/json" },
    body: "{}",
  });
  if (respuesta.ok) return "enviado";
  const motivo = ((await respuesta.json().catch(() => ({}))) as { reason?: unknown }).reason;
  if (respuesta.status === 410 || motivo === "BadDeviceToken" || motivo === "Unregistered") return "token_invalido";
  throw new Error(`APNs respondió ${respuesta.status} ${String(motivo ?? "")}`.trim());
}
