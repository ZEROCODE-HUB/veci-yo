import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
/*
  Se importan los módulos que corren en la función `pase-wallet`, no copias.
  Las claves y el certificado se generan aquí, en cada corrida: no hay ninguna
  credencial de prueba guardada en el repositorio.
*/
import { leerAjustesDeWallet } from "../../../../supabase/functions/_compartido/wallet/ajustesDeWallet";
import {
  aBase64,
  type Bytes,
  desdeBase64Url,
  hijos,
  horaUtc,
  leerNodo,
  nulo,
  oid,
  secuencia,
  conjunto,
  entero,
  explicito,
  tlv,
  utf8,
} from "../../../../supabase/functions/_compartido/wallet/der";
import {
  desfase,
  diaSiguiente,
  type EstanciaDelPase,
  fechaCorta,
  hoyEn,
  idDelPase,
  valorDelQr,
} from "../../../../supabase/functions/_compartido/wallet/estanciaDelPase";
import { emisorYSerie } from "../../../../supabase/functions/_compartido/wallet/firmaCms";
import {
  abrirLlave,
  cerrarLlave,
  enlaceConPaseDeWallet,
} from "../../../../supabase/functions/_compartido/wallet/llaveDelPase";
import { armarPkpass, jsonDelPase } from "../../../../supabase/functions/_compartido/wallet/paseApple";
import {
  actualizarEnGoogle,
  enlaceGoogle,
  LARGO_SEGURO_DEL_JWT,
  tokenDeAccesoGoogle,
} from "../../../../supabase/functions/_compartido/wallet/paseGoogle";
import type { Pedir } from "../../../../supabase/functions/_compartido/wallet/pedir";
import {
  avisarAlIphone,
  desdeLaMarca,
  marcaDeCambio,
  mismoTexto,
  rutaDeApple,
  tokenDelPase,
  tokenValido,
} from "../../../../supabase/functions/_compartido/wallet/servicioApple";
import { crc32 } from "../../../../supabase/functions/_compartido/wallet/zip";
import { pareceCodigo } from "../../visitas/helpers/estanciaDelCodigo";

const ESTANCIA: EstanciaDelPase = {
  codigo: "7A0C1B2C3D4E",
  nombre: "María Fernanda Quispe Mamani",
  condominio: "Edificio Las Barranqueras 246",
  unidad: "Torre 1 · Apto 102",
  fechaDesde: "2027-01-28",
  fechaHasta: "2027-02-02",
  zonaHoraria: "America/La_Paz",
  idioma: "es",
  vigente: true,
};

const RSA = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } as const;

async function clavesDePrueba() {
  const par = await crypto.subtle.generateKey(
    { ...RSA, modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1) },
    true,
    ["sign", "verify"],
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", par.privateKey));
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", par.publicKey));
  return { par, spki, pem: pem("PRIVATE KEY", pkcs8) };
}

function pem(tipo: string, der: Bytes): string {
  const b64 = aBase64(der).replace(/(.{64})/g, "$1\n");
  return `-----BEGIN ${tipo}-----\n${b64}\n-----END ${tipo}-----\n`;
}

/** Un certificado X.509 autofirmado, lo justo para firmar como lo haría Apple. */
async function certificadoDePrueba(par: CryptoKeyPair, spki: Bytes): Promise<Bytes> {
  const sha256ConRsa = secuencia(oid("1.2.840.113549.1.1.11"), nulo());
  const nombre = secuencia(conjunto(secuencia(oid("2.5.4.3"), utf8("Pase de prueba Veciyo"))));
  const tbs = secuencia(
    explicito(0, entero(2)),
    entero(4242),
    sha256ConRsa,
    nombre,
    secuencia(horaUtc(new Date(Date.UTC(2026, 0, 1))), horaUtc(new Date(Date.UTC(2040, 0, 1)))),
    nombre,
    spki,
  );
  const firma = new Uint8Array(await crypto.subtle.sign(RSA, par.privateKey, tbs));
  return secuencia(tbs, sha256ConRsa, tlv(0x03, Uint8Array.of(0), firma));
}

/** Los archivos de un ZIP sin compresión, leyendo sus cabeceras locales. */
function leerZip(zip: Bytes): Map<string, Bytes> {
  const vista = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const archivos = new Map<string, Bytes>();
  for (let i = 0; vista.getUint32(i, true) === 0x04034b50; ) {
    const crc = vista.getUint32(i + 14, true);
    const largo = vista.getUint32(i + 18, true);
    const largoNombre = vista.getUint16(i + 26, true);
    const nombre = new TextDecoder().decode(zip.slice(i + 30, i + 30 + largoNombre));
    const contenido = zip.slice(i + 30 + largoNombre, i + 30 + largoNombre + largo);
    expect(crc32(contenido)).toBe(crc);
    archivos.set(nombre, contenido);
    i += 30 + largoNombre + largo;
  }
  return archivos;
}

const hex = (b: ArrayBuffer | Bytes) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

describe("la llave del enlace", () => {
  it("se abre con el mismo secreto y trae el código y el nombre", async () => {
    const llave = await cerrarLlave("secreto-a", { codigo: "ABC123ABC123", nombre: "Diego", idioma: "es" });
    expect(await abrirLlave("secreto-a", llave, Date.now())).toEqual({
      codigo: "ABC123ABC123",
      nombre: "Diego",
      idioma: "es",
      vence: undefined,
    });
  });

  it("no lleva el nombre a la vista", async () => {
    const llave = await cerrarLlave("secreto-a", { codigo: "ABC123ABC123", nombre: "Diego", idioma: "es" });
    expect(new TextDecoder().decode(desdeBase64Url(llave))).not.toContain("Diego");
  });

  it("con otro secreto, alterada o vencida no vale", async () => {
    const llave = await cerrarLlave("secreto-a", { codigo: "ABC123ABC123", nombre: "Diego", idioma: "es" });
    expect(await abrirLlave("secreto-b", llave, Date.now())).toBeNull();
    const otraLetra = llave.slice(0, -2) + (llave.at(-2) === "A" ? "B" : "A") + llave.at(-1);
    expect(await abrirLlave("secreto-a", otraLetra, Date.now())).toBeNull();
    expect(await abrirLlave("secreto-a", "ABC123ABC123", Date.now())).toBeNull();

    const corta = await cerrarLlave("secreto-a", { codigo: "ABC123ABC123", nombre: "D", idioma: "es", vence: 1000 });
    expect(await abrirLlave("secreto-a", corta, 999)).not.toBeNull();
    expect(await abrirLlave("secreto-a", corta, 1001)).toBeNull();
  });

  it("el enlace del correo la lleva solo si hay secreto y es un enlace de QR", async () => {
    const web = "https://veciyo-web-seven.vercel.app";
    const conPase = await enlaceConPaseDeWallet(`${web}/qr/ABC123ABC123`, "Diego", "secreto-a");
    const llave = new URL(conPase).searchParams.get("pase")!;
    expect(conPase.startsWith(`${web}/qr/ABC123ABC123?pase=`)).toBe(true);
    expect((await abrirLlave("secreto-a", llave, Date.now()))?.codigo).toBe("ABC123ABC123");

    expect(await enlaceConPaseDeWallet(`${web}/qr/ABC123ABC123`, "Diego", undefined)).toBe(`${web}/qr/ABC123ABC123`);
    expect(await enlaceConPaseDeWallet(`${web}/r/ABC123ABC123`, "Diego", "secreto-a")).toBe(`${web}/r/ABC123ABC123`);
    expect(await enlaceConPaseDeWallet(`${web}/qr/ABC123ABC123`, " ", "secreto-a")).toBe(`${web}/qr/ABC123ABC123`);
  });
});

describe("lo que lleva el pase", () => {
  it("el QR es el de la app y la portería lo reconoce", () => {
    expect(valorDelQr("7a0c1b2c3d4e")).toBe("VECIYO:7A0C1B2C3D4E");
    expect(pareceCodigo(valorDelQr(ESTANCIA.codigo), 12)).toBe(true);
  });

  it("las fechas van a la hora del edificio, con su horario de verano", () => {
    expect(desfase("America/La_Paz", "2027-01-28")).toBe("-04:00");
    expect(desfase("America/Bogota", "2027-07-01")).toBe("-05:00");
    expect(desfase("America/Santiago", "2027-01-15")).toBe("-03:00");
    expect(desfase("America/Santiago", "2027-07-15")).toBe("-04:00");
    expect(desfase("UTC", "2027-07-15")).toBe("+00:00");
    expect(diaSiguiente("2027-02-28")).toBe("2027-03-01");
    expect(diaSiguiente("2027-12-31")).toBe("2028-01-01");
    expect(fechaCorta("2027-01-28")).toBe("28/01/2027");
  });

  it("hoy es el día del edificio, no el de Londres", () => {
    // 03:00 UTC del 29 son las 23:00 del 28 en La Paz.
    expect(hoyEn("America/La_Paz", Date.UTC(2027, 0, 29, 3))).toBe("2027-01-28");
    expect(hoyEn("UTC", Date.UTC(2027, 0, 29, 3))).toBe("2027-01-29");
  });

  it("cada persona del grupo tiene su propio pase", async () => {
    const a = await idDelPase({ codigo: "ABC123ABC123", nombre: "Diego Ortiz" });
    expect(await idDelPase({ codigo: "ABC123ABC123", nombre: " diego ortiz " })).toBe(a);
    expect(await idDelPase({ codigo: "ABC123ABC123", nombre: "Lucía Ortiz" })).not.toBe(a);
    expect(a).toMatch(/^ABC123ABC123-[0-9a-f]{16}$/);
  });
});

describe("Google Wallet", () => {
  it("el enlace lleva un JWT RS256 firmado por la cuenta de servicio, dentro del largo seguro", async () => {
    const { par, pem: clave } = await clavesDePrueba();
    const ajustes = {
      emisorId: "3388000000012345678",
      correoCuenta: "wallet@proyecto-de-prueba.iam.gserviceaccount.com",
      clavePrivada: clave,
      logoUrl: "https://veciyo-web-seven.vercel.app/wallet-logo.png",
    };
    const url = await enlaceGoogle(ESTANCIA, ajustes, Date.UTC(2027, 0, 20));
    expect(url.startsWith("https://pay.google.com/gp/v/save/")).toBe(true);

    const jwt = url.split("/").pop()!;
    expect(jwt.length).toBeLessThan(LARGO_SEGURO_DEL_JWT);
    const [cabecera, carga, firma] = jwt.split(".");
    expect(
      await crypto.subtle.verify(RSA, par.publicKey, desdeBase64Url(firma), new TextEncoder().encode(`${cabecera}.${carga}`)),
    ).toBe(true);

    const leer = (s: string) => JSON.parse(new TextDecoder().decode(desdeBase64Url(s)));
    expect(leer(cabecera)).toEqual({ alg: "RS256", typ: "JWT" });
    const claims = leer(carga);
    expect(claims).toMatchObject({ iss: ajustes.correoCuenta, aud: "google", typ: "savetowallet" });
    expect(claims.payload.genericClasses).toEqual([{ id: "3388000000012345678.veciyo_estancia" }]);
    const objeto = claims.payload.genericObjects[0];
    expect(objeto.id).toMatch(/^3388000000012345678\.7A0C1B2C3D4E-[0-9a-f]{16}$/);
    expect(objeto.classId).toBe("3388000000012345678.veciyo_estancia");
    expect(objeto.barcode).toEqual({ type: "QR_CODE", value: "VECIYO:7A0C1B2C3D4E", alternateText: "7A0C1B2C3D4E" });
    expect(objeto.header.defaultValue.value).toBe(ESTANCIA.nombre);
    expect(objeto.cardTitle.defaultValue.value).toBe(ESTANCIA.condominio);
    expect(objeto.validTimeInterval).toEqual({
      start: { date: "2027-01-28T00:00:00-04:00" },
      end: { date: "2027-02-03T00:00:00-04:00" },
    });
    expect(objeto.logo.sourceUri.uri).toBe(ajustes.logoUrl);
  });

  it("no lleva nada que no muestren ya el QR de la app y el correo", async () => {
    const { pem: clave } = await clavesDePrueba();
    const url = await enlaceGoogle(ESTANCIA, { emisorId: "1", correoCuenta: "a@b.c", clavePrivada: clave }, 0);
    const claims = JSON.parse(new TextDecoder().decode(desdeBase64Url(url.split("/").pop()!.split(".")[1])));
    const carga = JSON.stringify(claims.payload);
    for (const dato of [ESTANCIA.nombre, ESTANCIA.condominio, ESTANCIA.unidad, "28/01/2027", "02/02/2027"]) {
      expect(carga).toContain(dato);
    }
    expect(carga).not.toMatch(/documento|correo|tel[eé]fono|@/i);
  });
});

describe("Apple Wallet", () => {
  it("el pass.json tiene lo que Apple exige", async () => {
    const pase = await jsonDelPase(ESTANCIA, {
      passTypeId: "pass.com.veciyo.prueba",
      teamId: "ABCDE12345",
      certificado: "",
      clave: "",
      intermedio: "",
    });
    expect(pase).toMatchObject({
      formatVersion: 1,
      passTypeIdentifier: "pass.com.veciyo.prueba",
      teamIdentifier: "ABCDE12345",
      organizationName: "Veciyo",
      expirationDate: "2027-02-03T00:00:00-04:00",
      barcodes: [{ format: "PKBarcodeFormatQR", message: "VECIYO:7A0C1B2C3D4E", messageEncoding: "iso-8859-1" }],
    });
    expect(pase.serialNumber).toMatch(/^7A0C1B2C3D4E-[0-9a-f]{16}$/);
    expect(pase.generic.primaryFields[0].value).toBe(ESTANCIA.nombre);
    expect(pase.generic.secondaryFields.map((f) => f.value)).toEqual([
      "2027-01-28T00:00:00-04:00",
      "2027-02-02T00:00:00-04:00",
    ]);
  });

  it("el .pkpass trae el manifiesto correcto y una firma PKCS #7 válida del manifiesto", async () => {
    const { par, spki, pem: clave } = await clavesDePrueba();
    const certificado = await certificadoDePrueba(par, spki);
    const ajustes = {
      passTypeId: "pass.com.veciyo.prueba",
      teamId: "ABCDE12345",
      certificado: pem("CERTIFICATE", certificado),
      clave,
      intermedio: pem("CERTIFICATE", certificado),
    };
    const archivos = leerZip(await armarPkpass(ESTANCIA, ajustes, new Date(Date.UTC(2027, 0, 20))));

    expect([...archivos.keys()].sort()).toEqual(
      ["icon.png", "icon@2x.png", "icon@3x.png", "logo.png", "logo@2x.png", "logo@3x.png", "manifest.json", "pass.json", "signature"],
    );
    const manifest = archivos.get("manifest.json")!;
    const manifiesto = JSON.parse(new TextDecoder().decode(manifest)) as Record<string, string>;
    expect(Object.keys(manifiesto).sort()).toEqual([...archivos.keys()].filter((n) => n !== "manifest.json" && n !== "signature").sort());
    for (const [nombre, sha1] of Object.entries(manifiesto)) {
      expect(hex(await crypto.subtle.digest("SHA-1", archivos.get(nombre)!))).toBe(sha1);
    }

    // ContentInfo → [0] SignedData → SignerInfo: se comprueba la firma a mano.
    const [, envuelto] = hijos(leerNodo(archivos.get("signature")!));
    const [firmado] = hijos(envuelto);
    const partes = hijos(firmado);
    expect(hijos(partes[3])).toHaveLength(2);
    const [firmante] = hijos(partes[4]);
    const [, emisorSerie, , atributos, , firma] = hijos(firmante);
    const { emisor, serie } = emisorYSerie(certificado);
    expect(hex(emisorSerie.valor)).toBe(hex(new Uint8Array([...emisor, ...serie])));

    const comoSet = Uint8Array.from(atributos.crudo);
    comoSet[0] = 0x31;
    expect(await crypto.subtle.verify(RSA, par.publicKey, firma.valor, comoSet)).toBe(true);
    const resumen = hex(await crypto.subtle.digest("SHA-256", manifest));
    expect(hex(atributos.valor)).toContain(resumen);
  });

  it.skipIf(spawnSync("openssl", ["version"]).status !== 0)(
    "openssl da la firma por buena (comprobación independiente)",
    async () => {
      const { par, spki, pem: clave } = await clavesDePrueba();
      const certificado = await certificadoDePrueba(par, spki);
      const certPem = pem("CERTIFICATE", certificado);
      const archivos = leerZip(
        await armarPkpass(
          ESTANCIA,
          { passTypeId: "pass.com.veciyo.prueba", teamId: "ABCDE12345", certificado: certPem, clave, intermedio: certPem },
          new Date(),
        ),
      );
      const dir = mkdtempSync(join(tmpdir(), "pase-wallet-"));
      try {
        writeFileSync(join(dir, "manifest.json"), archivos.get("manifest.json")!);
        writeFileSync(join(dir, "signature"), archivos.get("signature")!);
        writeFileSync(join(dir, "ca.pem"), certPem);
        const r = spawnSync("openssl", [
          "cms", "-verify", "-binary", "-inform", "DER",
          "-in", join(dir, "signature"),
          "-content", join(dir, "manifest.json"),
          "-CAfile", join(dir, "ca.pem"),
          "-purpose", "any",
          "-out", join(dir, "salida"),
        ]);
        expect(r.stderr.toString()).toMatch(/Verification successful/i);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );
});

describe("los ajustes", () => {
  const COMPLETOS: Record<string, string> = {
    WALLET_FIRMA_SECRETO: "s",
    WALLET_GOOGLE_EMISOR_ID: "3388000000012345678",
    WALLET_GOOGLE_CUENTA_SERVICIO: JSON.stringify({ client_email: "a@b.c", private_key: "-----BEGIN PRIVATE KEY-----" }),
    WALLET_APPLE_PASS_TYPE_ID: "pass.com.veciyo",
    WALLET_APPLE_TEAM_ID: "ABCDE12345",
    WALLET_APPLE_CERTIFICADO: "c",
    WALLET_APPLE_CLAVE: "k",
    WALLET_APPLE_WWDR: "w",
  };
  const sin = (...nombres: string[]) => (n: string) => (nombres.includes(n) ? undefined : COMPLETOS[n]);

  it("con todo, los dos encendidos", () => {
    const a = leerAjustesDeWallet((n) => COMPLETOS[n]);
    expect(a.google?.correoCuenta).toBe("a@b.c");
    expect(a.apple?.passTypeId).toBe("pass.com.veciyo");
  });

  it("falta una pieza y ese Wallet se apaga, sin tocar el otro", () => {
    expect(leerAjustesDeWallet(sin("WALLET_APPLE_WWDR")).apple).toBeNull();
    expect(leerAjustesDeWallet(sin("WALLET_APPLE_WWDR")).google).not.toBeNull();
    expect(leerAjustesDeWallet(sin("WALLET_GOOGLE_CUENTA_SERVICIO")).google).toBeNull();
    expect(leerAjustesDeWallet(sin("WALLET_GOOGLE_CUENTA_SERVICIO")).apple).not.toBeNull();
  });

  it("sin el secreto de la llave, ninguno", () => {
    const a = leerAjustesDeWallet(sin("WALLET_FIRMA_SECRETO"));
    expect(a.google).toBeNull();
    expect(a.apple).toBeNull();
  });

  it("una cuenta de servicio que no es JSON o un emisor que no es número no encienden Google", () => {
    expect(leerAjustesDeWallet((n) => (n === "WALLET_GOOGLE_CUENTA_SERVICIO" ? "{no" : COMPLETOS[n])).google).toBeNull();
    expect(leerAjustesDeWallet((n) => (n === "WALLET_GOOGLE_EMISOR_ID" ? "abc" : COMPLETOS[n])).google).toBeNull();
  });
});

/** Un `fetch` de mentira que apunta lo que se le pide y responde lo que se le diga. */
function pedirDePrueba(responder: (url: string, init: RequestInit) => Response) {
  const pedidos: { url: string; init: RequestInit }[] = [];
  const pedir: Pedir = async (url, init) => {
    pedidos.push({ url, init });
    return responder(url, init);
  };
  return { pedir, pedidos };
}

const APPLE = { passTypeId: "pass.com.veciyo.prueba", teamId: "ABCDE12345", certificado: "", clave: "", intermedio: "" };

describe("el pase se actualiza: Google", () => {
  it("pide el token con un JWT de la cuenta de servicio y el alcance de emisor", async () => {
    const { par, pem: clave } = await clavesDePrueba();
    const { pedir, pedidos } = pedirDePrueba(() => Response.json({ access_token: "tok-1" }));
    const token = await tokenDeAccesoGoogle(
      { emisorId: "1", correoCuenta: "wallet@prueba.iam.gserviceaccount.com", clavePrivada: clave },
      Date.UTC(2027, 0, 20),
      pedir,
    );
    expect(token).toBe("tok-1");
    expect(pedidos[0].url).toBe("https://oauth2.googleapis.com/token");
    const cuerpo = new URLSearchParams(String(pedidos[0].init.body));
    expect(cuerpo.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    const [cabecera, carga, firma] = cuerpo.get("assertion")!.split(".");
    expect(
      await crypto.subtle.verify(RSA, par.publicKey, desdeBase64Url(firma), new TextEncoder().encode(`${cabecera}.${carga}`)),
    ).toBe(true);
    expect(JSON.parse(new TextDecoder().decode(desdeBase64Url(carga)))).toMatchObject({
      iss: "wallet@prueba.iam.gserviceaccount.com",
      scope: "https://www.googleapis.com/auth/wallet_object.issuer",
      aud: "https://oauth2.googleapis.com/token",
    });
  });

  it("si Google no da el token, lo dice", async () => {
    const { pem: clave } = await clavesDePrueba();
    const { pedir } = pedirDePrueba(() => Response.json({ error_description: "Invalid JWT" }, { status: 400 }));
    await expect(
      tokenDeAccesoGoogle({ emisorId: "1", correoCuenta: "a@b.c", clavePrivada: clave }, 0, pedir),
    ).rejects.toThrow(/Google no dio el token: 400 Invalid JWT/);
  });

  it("cambia el MISMO objeto con las fechas nuevas, y lo da por vencido si se cancela", async () => {
    const { pem: clave } = await clavesDePrueba();
    const ajustes = { emisorId: "3388", correoCuenta: "a@b.c", clavePrivada: clave };
    const { pedir, pedidos } = pedirDePrueba(() => Response.json({}));
    const serial = "7A0C1B2C3D4E-0123456789abcdef";
    const cambiada = { ...ESTANCIA, serial, nombre: "María F. Quispe", fechaHasta: "2027-02-05" };

    expect(await actualizarEnGoogle(cambiada, ajustes, "tok", pedir)).toBe("actualizado");
    expect(await actualizarEnGoogle({ ...cambiada, vigente: false }, ajustes, "tok", pedir)).toBe("actualizado");

    const [activo, vencido] = pedidos.map((p) => ({ ...p, cuerpo: JSON.parse(String(p.init.body)) }));
    expect(activo.url).toBe(`https://walletobjects.googleapis.com/walletobjects/v1/genericObject/3388.${serial}`);
    expect(activo.init.method).toBe("PATCH");
    expect(new Headers(activo.init.headers).get("Authorization")).toBe("Bearer tok");
    // El nombre cambió y el id no: el pase guardado es el mismo.
    expect(activo.cuerpo.id).toBe(`3388.${serial}`);
    expect(activo.cuerpo.header.defaultValue.value).toBe("María F. Quispe");
    expect(activo.cuerpo.validTimeInterval.end).toEqual({ date: "2027-02-06T00:00:00-04:00" });
    expect(activo.cuerpo.state).toBe("ACTIVE");
    expect(vencido.cuerpo.state).toBe("EXPIRED");
  });

  it("un pase que nadie guardó no es un error", async () => {
    const { pem: clave } = await clavesDePrueba();
    const { pedir } = pedirDePrueba(() => new Response("{}", { status: 404 }));
    expect(
      await actualizarEnGoogle(ESTANCIA, { emisorId: "1", correoCuenta: "a@b.c", clavePrivada: clave }, "t", pedir),
    ).toBe("sin_guardar");
  });

  it("el enlace de una estancia anulada lleva el estado; la vigente no lo lleva (el JWT no crece)", async () => {
    const { pem: clave } = await clavesDePrueba();
    const ajustes = { emisorId: "1", correoCuenta: "a@b.c", clavePrivada: clave };
    const objeto = async (e: EstanciaDelPase) =>
      JSON.parse(new TextDecoder().decode(desdeBase64Url((await enlaceGoogle(e, ajustes, 0)).split("/").pop()!.split(".")[1])))
        .payload.genericObjects[0];
    expect((await objeto(ESTANCIA)).state).toBeUndefined();
    expect((await objeto({ ...ESTANCIA, vigente: false })).state).toBe("EXPIRED");
  });
});

describe("el pase se actualiza: Apple", () => {
  it("lleva el servicio web y su token; anulado, `voided`", async () => {
    const vigente = await jsonDelPase(ESTANCIA, APPLE, { url: "https://x.supabase.co/functions/v1/pase-wallet", token: "t".repeat(43) });
    expect(vigente).toMatchObject({
      webServiceURL: "https://x.supabase.co/functions/v1/pase-wallet",
      authenticationToken: "t".repeat(43),
    });
    expect(vigente).not.toHaveProperty("voided");
    expect(await jsonDelPase({ ...ESTANCIA, vigente: false }, APPLE)).toMatchObject({ voided: true });
  });

  it("la serie guardada manda sobre la que saldría del nombre nuevo", async () => {
    const pase = await jsonDelPase({ ...ESTANCIA, nombre: "Otro nombre", serial: "7A0C1B2C3D4E-fijo" }, APPLE);
    expect(pase.serialNumber).toBe("7A0C1B2C3D4E-fijo");
  });

  it("reconoce las cinco rutas del iPhone, con o sin el nombre de la función delante", () => {
    const base = "/functions/v1/pase-wallet";
    expect(rutaDeApple("POST", `${base}/v1/devices/abc123/registrations/pass.com.veciyo.prueba/7A0C-1`)).toEqual({
      tipo: "registrar",
      dispositivo: "abc123",
      passTypeId: "pass.com.veciyo.prueba",
      serie: "7A0C-1",
    });
    expect(rutaDeApple("DELETE", "/pase-wallet/v1/devices/abc123/registrations/pass.x/7A0C-1")?.tipo).toBe("baja");
    expect(rutaDeApple("GET", "/pase-wallet/v1/devices/abc123/registrations/pass.x")).toEqual({
      tipo: "cambiados",
      dispositivo: "abc123",
      passTypeId: "pass.x",
    });
    expect(rutaDeApple("GET", "/pase-wallet/v1/passes/pass.x/7A0C-1")).toEqual({ tipo: "pase", passTypeId: "pass.x", serie: "7A0C-1" });
    expect(rutaDeApple("POST", "/pase-wallet/v1/log")).toEqual({ tipo: "log" });
  });

  it("lo que no es del iPhone sigue siendo de la app", () => {
    expect(rutaDeApple("POST", "/pase-wallet")).toBeNull();
    expect(rutaDeApple("GET", "/pase-wallet")).toBeNull();
    expect(rutaDeApple("GET", "/pase-wallet/v1/devices/abc/registrations/pass.x/serie")).toBeNull();
    expect(rutaDeApple("POST", "/pase-wallet/v1/passes/pass.x/serie")).toBeNull();
    expect(rutaDeApple("GET", "/pase-wallet/v1/passes/pass.x/..%2F..")).toBeNull();
  });

  it("el token sale del secreto y la serie: otro secreto u otra serie no valen", async () => {
    const token = await tokenDelPase("secreto-a", "SERIE-1");
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await tokenDelPase("secreto-a", "SERIE-1")).toBe(token);
    expect(await tokenValido("secreto-a", "SERIE-1", `ApplePass ${token}`)).toBe(true);
    expect(await tokenValido("secreto-b", "SERIE-1", `ApplePass ${token}`)).toBe(false);
    expect(await tokenValido("secreto-a", "SERIE-2", `ApplePass ${token}`)).toBe(false);
    expect(await tokenValido("secreto-a", "SERIE-1", `Bearer ${token}`)).toBe(false);
    expect(await tokenValido("secreto-a", "SERIE-1", null)).toBe(false);
    expect(mismoTexto("abc", "abc")).toBe(true);
    expect(mismoTexto("abc", "abd")).toBe(false);
    expect(mismoTexto("abc", "abcd")).toBe(false);
  });

  it("la marca de cambio va y vuelve, y lo cambiado en el mismo milisegundo no se repite", () => {
    const cambio = Date.parse("2027-01-20T15:30:00.123Z");
    const marca = marcaDeCambio(cambio);
    expect(marca).toBe(String(cambio));
    expect(Date.parse(desdeLaMarca(marca)!)).toBeGreaterThan(cambio);
    expect(desdeLaMarca(null)).toBeNull();
    expect(desdeLaMarca("ayer")).toBeNull();
  });

  it("el aviso a APNs va vacío, con el Pass Type ID de tema; un token muerto se reconoce", async () => {
    const token = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
    const bien = pedirDePrueba(() => new Response(null, { status: 200 }));
    expect(await avisarAlIphone(token, "pass.com.veciyo.prueba", bien.pedir)).toBe("enviado");
    expect(bien.pedidos[0].url).toBe(`https://api.push.apple.com/3/device/${token}`);
    expect(bien.pedidos[0].init.body).toBe("{}");
    expect(new Headers(bien.pedidos[0].init.headers).get("apns-topic")).toBe("pass.com.veciyo.prueba");

    const muerto = pedirDePrueba(() => Response.json({ reason: "Unregistered" }, { status: 410 }));
    expect(await avisarAlIphone(token, "pass.x", muerto.pedir)).toBe("token_invalido");
    const malo = pedirDePrueba(() => Response.json({ reason: "BadDeviceToken" }, { status: 400 }));
    expect(await avisarAlIphone(token, "pass.x", malo.pedir)).toBe("token_invalido");
    const caido = pedirDePrueba(() => Response.json({ reason: "InternalServerError" }, { status: 500 }));
    await expect(avisarAlIphone(token, "pass.x", caido.pedir)).rejects.toThrow(/APNs respondió 500 InternalServerError/);

    const nadie = pedirDePrueba(() => new Response(null));
    expect(await avisarAlIphone("no-es-hex", "pass.x", nadie.pedir)).toBe("token_invalido");
    expect(nadie.pedidos).toHaveLength(0);
  });
});
