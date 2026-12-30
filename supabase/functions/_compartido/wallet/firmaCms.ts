/**
 * La firma del pase de Apple Wallet (30/12/2026): un PKCS #7 «detached» del
 * `manifest.json`, hecho con el certificado del Pass Type ID y con el
 * intermedio WWDR de Apple dentro, como pide «Building a pass»:
 * https://developer.apple.com/documentation/walletpasses/building-a-pass
 *
 * Es un CMS SignedData (RFC 5652) con tres atributos firmados --tipo de
 * contenido, hora y resumen-- y RSA con SHA-256.
 */
import {
  type Bytes,
  conjunto,
  entero,
  explicito,
  hijos,
  horaUtc,
  leerNodo,
  nulo,
  octetos,
  oid,
  secuencia,
  TAG,
  tlv,
} from "./der.ts";

const OID = {
  data: "1.2.840.113549.1.7.1",
  signedData: "1.2.840.113549.1.7.2",
  contentType: "1.2.840.113549.1.9.3",
  messageDigest: "1.2.840.113549.1.9.4",
  signingTime: "1.2.840.113549.1.9.5",
  sha256: "2.16.840.1.101.3.4.2.1",
  rsa: "1.2.840.113549.1.1.1",
};

const algoritmo = (o: string) => secuencia(oid(o), nulo());

/** El emisor y el número de serie de un certificado, tal cual vienen en él. */
export function emisorYSerie(certificado: Bytes): { emisor: Bytes; serie: Bytes } {
  const [tbs] = hijos(leerNodo(certificado));
  const campos = hijos(tbs);
  // La versión va en `[0]` y es opcional: si está, el número de serie es el segundo.
  const i = campos[0].tag === 0xa0 ? 1 : 0;
  if (campos[i].tag !== TAG.integer || campos[i + 2].tag !== TAG.sequence) {
    throw new Error("El certificado no tiene la forma de un X.509");
  }
  return { serie: campos[i].crudo, emisor: campos[i + 2].crudo };
}

export interface DatosDeFirma {
  /** El certificado del Pass Type ID, en DER. */
  certificado: Bytes;
  /** El intermedio de Apple (WWDR), en DER. */
  intermedio: Bytes;
  clave: CryptoKey;
  /** La hora de la firma; se pasa para que las pruebas no dependan del reloj. */
  momento: Date;
}

export async function firmarDesacoplado(contenido: Bytes, d: DatosDeFirma): Promise<Bytes> {
  const resumen = new Uint8Array(await crypto.subtle.digest("SHA-256", contenido));
  const atributos = [
    secuencia(oid(OID.contentType), conjunto(oid(OID.data))),
    secuencia(oid(OID.signingTime), conjunto(horaUtc(d.momento))),
    secuencia(oid(OID.messageDigest), conjunto(octetos(resumen))),
  ];
  // Se firma el SET de atributos; dentro del SignerInfo va con la etiqueta [0].
  const firmados = conjunto(...atributos);
  const firma = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", d.clave, firmados),
  );
  const { emisor, serie } = emisorYSerie(d.certificado);
  const firmante = secuencia(
    entero(1),
    secuencia(emisor, serie),
    algoritmo(OID.sha256),
    tlv(0xa0, leerNodo(firmados).valor),
    algoritmo(OID.rsa),
    octetos(firma),
  );
  const firmado = secuencia(
    entero(1),
    conjunto(algoritmo(OID.sha256)),
    secuencia(oid(OID.data)),
    tlv(0xa0, d.certificado, d.intermedio),
    conjunto(firmante),
  );
  return secuencia(oid(OID.signedData), explicito(0, firmado));
}
