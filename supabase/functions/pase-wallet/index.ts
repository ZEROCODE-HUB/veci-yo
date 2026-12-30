/**
 * pase-wallet · el QR del huésped temporal en Google Wallet y Apple Wallet
 * (30/12/2026)
 *
 * Para la app y la web:
 *
 *   POST { accion: "disponibles" }
 *     → { google, apple }: qué Wallet tiene sus credenciales puestas. Sin
 *       ellas el botón no se enseña.
 *   POST { accion: "enlace", tipo: "google" | "apple", unidadId }   (con sesión)
 *   POST { accion: "enlace", tipo, llave }                          (sin sesión)
 *     → { url }: el enlace para guardar el pase.
 *   GET  ?llave=…
 *     → el `.pkpass`. Lo abre Safari, que es quien enseña «Agregar».
 *
 * Para la base (solo con la clave de servicio):
 *
 *   POST { accion: "actualizar", visitaId }
 *     → rehace los pases emitidos de esa estancia: Google por su API, Apple
 *       avisando por APNs a cada iPhone apuntado. Lo llama el disparador de
 *       `20261230100000_pases_de_wallet_actualizables.sql` cuando cambian las
 *       fechas, la vivienda, el nombre, o la estancia se cancela.
 *
 * Para Apple Wallet (el iPhone, con `Authorization: ApplePass <token>`):
 *   las rutas `/v1/...` de `servicioApple.ts`.
 *
 * Quién tiene derecho al pase, comprobado aquí y no en la pantalla:
 *   · con sesión (la app): `mi_codigo_de_acceso` con la sesión de la persona,
 *     la misma función que pinta su QR. Si a ella no le devuelve código, no hay
 *     pase;
 *   · sin sesión (la web del correo): la llave cifrada que lleva el enlace del
 *     correo de ingreso aprobado (`llaveDelPase.ts`). El código solo no vale:
 *     está en el propio QR, y cualquiera que vea una foto lo tendría;
 *   · el iPhone: el token del pase, que se deriva del secreto y la serie.
 *   Para emitirlo la estancia tiene que seguir vigente: ni cancelada, ni
 *   finalizada, ni con la salida ya pasada en el reloj del edificio, ni la
 *   persona rechazada por el anfitrión. Al actualizarlo, si ya no lo está, el
 *   pase se anula en vez de negarse.
 *
 * Se despliega sin comprobar el JWT (`--no-verify-jwt`): la web, Safari y el
 * iPhone llaman sin sesión. La sesión, cuando la hay, se comprueba dentro.
 */
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { CORS, responderPreflight } from "../_compartido/cors.ts";
import { leerAjustesDeWallet } from "../_compartido/wallet/ajustesDeWallet.ts";
import type { Bytes } from "../_compartido/wallet/der.ts";
import { type EstanciaDelPase, hoyEn, idDelPase } from "../_compartido/wallet/estanciaDelPase.ts";
import { abrirLlave, cerrarLlave } from "../_compartido/wallet/llaveDelPase.ts";
import { armarPkpass, TIPO_PKPASS } from "../_compartido/wallet/paseApple.ts";
import { actualizarEnGoogle, enlaceGoogle, tokenDeAccesoGoogle } from "../_compartido/wallet/paseGoogle.ts";
import type { Pedir } from "../_compartido/wallet/pedir.ts";
import {
  avisarAlIphone,
  desdeLaMarca,
  marcaDeCambio,
  type RutaDeApple,
  rutaDeApple,
  tokenDelPase,
  tokenValido,
} from "../_compartido/wallet/servicioApple.ts";

const json = (cuerpo: unknown, status: number) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

/** Lo que tarda en vencer el enlace del `.pkpass` que se le da a la app. */
const VIGENCIA_DEL_ENLACE_MS = 15 * 60 * 1000;

const ajustes = leerAjustesDeWallet((n) => Deno.env.get(n));
const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const servicioWeb = `${url}/functions/v1/pase-wallet`;

type Rechazo = { error: string; status: number };
type Plataforma = "google" | "apple";
type Estancia = EstanciaDelPase & { visitaId: string; condominioId: string; invitadoId: string | null };

interface Invitado {
  id: string;
  nombre: string;
  apellidos: string | null;
  revision_anfitrion: string | null;
}

const nombreCompleto = (i: { nombre: string; apellidos: string | null }) =>
  [i.nombre, i.apellidos].filter(Boolean).join(" ").trim();

const SELECT_VISITA =
  "id, codigo_acceso, estado, fecha_desde, fecha_hasta, condominio_id, condominio:condominio_id ( nombre ), unidad:unidad_id ( codigo )";

/**
 * La estancia de huésped temporal, con `vigente` dicho: si se canceló,
 * terminó o ya pasó la salida en el reloj del edificio, no lo está.
 */
async function cargarEstancia(
  filtro: { codigo: string } | { visitaId: string },
  idioma: string,
): Promise<Omit<Estancia, "nombre" | "invitadoId"> | Rechazo> {
  let consulta = admin.from("visita").select(SELECT_VISITA).eq("tipo", "huesped_temporal");
  consulta = "codigo" in filtro
    ? consulta.eq("codigo_acceso", filtro.codigo.toUpperCase())
    : consulta.eq("id", filtro.visitaId);
  const { data: v, error } = await consulta.maybeSingle();
  if (error) return { error: error.message, status: 500 };
  if (!v?.codigo_acceso || !v.fecha_desde || !v.fecha_hasta) {
    return { error: "Esa estancia no existe o ya terminó", status: 404 };
  }
  const { data: zona, error: errorZona } = await admin.rpc("zona_horaria_del_condominio", {
    p_condominio_id: v.condominio_id,
  });
  if (errorZona || !zona) return { error: errorZona?.message ?? "El edificio no tiene zona horaria", status: 500 };
  const vigente = v.estado !== "cancelada" && v.estado !== "finalizada" && v.fecha_hasta >= hoyEn(zona, Date.now());
  return {
    visitaId: v.id,
    condominioId: v.condominio_id,
    codigo: v.codigo_acceso,
    condominio: v.condominio?.nombre ?? "",
    unidad: v.unidad?.codigo ?? "",
    fechaDesde: v.fecha_desde,
    fechaHasta: v.fecha_hasta,
    zonaHoraria: zona,
    idioma,
    vigente,
  };
}

const NO_VIGENTE: Rechazo = { error: "Esa estancia no existe o ya terminó", status: 404 };

async function invitados(visitaId: string, filtro: { usuarioId?: string; nombre?: string; id?: string }) {
  let q = admin.from("invitado").select("id, nombre, apellidos, revision_anfitrion").eq("visita_id", visitaId);
  if (filtro.usuarioId) q = q.eq("usuario_id", filtro.usuarioId);
  if (filtro.nombre) q = q.eq("es_menor", false).eq("nombre", filtro.nombre);
  if (filtro.id) q = q.eq("id", filtro.id);
  const { data, error } = await q;
  return { filas: (data ?? []) as Invitado[], error: error?.message ?? null };
}

const rechazado = (i: Invitado | undefined) => i?.revision_anfitrion === "rechazada";

/** Con sesión: el código que la base le da a esa persona y su nombre. */
async function desdeLaSesion(autorizacion: string, unidadId: string): Promise<Estancia | Rechazo> {
  const comoLaPersona: SupabaseClient = createClient(url, anon, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  });
  const { data: quien } = await comoLaPersona.auth.getUser();
  if (!quien?.user) return { error: "Inicia sesión para guardar tu pase", status: 401 };

  const { data: filas, error } = await comoLaPersona.rpc("mi_codigo_de_acceso", { p_unidad_id: unidadId });
  if (error) return { error: error.message, status: 500 };
  const codigo = (filas as { codigo: string | null }[] | null)?.[0]?.codigo;
  if (!codigo) return { error: "Todavía no tienes QR de entrada en esta vivienda", status: 404 };

  const { data: perfil } = await admin.from("perfil").select("idioma").eq("id", quien.user.id).maybeSingle();
  const estancia = await cargarEstancia({ codigo }, perfil?.idioma ?? "es");
  if ("error" in estancia) return estancia;
  if (!estancia.vigente) return NO_VIGENTE;

  const { filas: [invitado], error: errorInvitado } = await invitados(estancia.visitaId, { usuarioId: quien.user.id });
  if (errorInvitado) return { error: errorInvitado, status: 500 };
  if (!invitado || rechazado(invitado)) return { error: "No eres huésped de esta estancia", status: 403 };
  return { ...estancia, nombre: nombreCompleto(invitado), invitadoId: invitado.id };
}

/**
 * Sin sesión: lo que dice la llave. El correo solo trae el nombre de pila;
 * si en la estancia hay una sola persona adulta con ese nombre, se le pone
 * su apellido.
 */
async function desdeLaLlave(llave: string): Promise<Estancia | Rechazo> {
  const abierta = ajustes.secreto ? await abrirLlave(ajustes.secreto, llave, Date.now()) : null;
  if (!abierta) return { error: "Este enlace no vale. Ábrelo otra vez desde el correo.", status: 403 };
  const estancia = await cargarEstancia({ codigo: abierta.codigo }, abierta.idioma);
  if ("error" in estancia) return estancia;
  if (!estancia.vigente) return NO_VIGENTE;

  const { filas: mismos } = await invitados(estancia.visitaId, { nombre: abierta.nombre });
  const unico = mismos.length === 1 ? mismos[0] : undefined;
  if (mismos.length > 0 && mismos.every(rechazado)) return { error: "No eres huésped de esta estancia", status: 403 };
  return {
    ...estancia,
    nombre: unico ? nombreCompleto(unico) : abierta.nombre,
    invitadoId: unico?.id ?? null,
  };
}

/**
 * Apunta el pase emitido (o reusa el que ya había para esa persona en esa
 * estancia) y devuelve su serie, que no cambia nunca.
 */
async function registrarPase(e: Estancia, plataforma: Plataforma): Promise<string> {
  let q = admin.from("pase_wallet").select("id, serie").eq("visita_id", e.visitaId).eq("plataforma", plataforma);
  q = e.invitadoId ? q.eq("invitado_id", e.invitadoId) : q.is("invitado_id", null).eq("nombre", e.nombre);
  const { data: previo, error } = await q.limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (previo) {
    await admin.from("pase_wallet").update({ nombre: e.nombre, idioma: e.idioma }).eq("id", previo.id);
    return previo.serie;
  }
  const serie = await idDelPase(e);
  const { error: errorAlta } = await admin.from("pase_wallet").upsert(
    {
      condominio_id: e.condominioId,
      visita_id: e.visitaId,
      invitado_id: e.invitadoId,
      plataforma,
      serie,
      nombre: e.nombre,
      idioma: e.idioma,
    },
    { onConflict: "plataforma,serie", ignoreDuplicates: true },
  );
  if (errorAlta) throw new Error(errorAlta.message);
  return serie;
}

interface PaseEmitido {
  id: string;
  visita_id: string;
  invitado_id: string | null;
  plataforma: Plataforma;
  serie: string;
  nombre: string;
  idioma: string;
  cambiado_en: string;
}

/**
 * Lo que tiene que enseñar hoy un pase ya emitido. Si la persona se quitó o
 * la rechazaron, el pase queda anulado.
 */
async function estanciaDelPaseEmitido(p: PaseEmitido): Promise<Estancia | Rechazo> {
  const estancia = await cargarEstancia({ visitaId: p.visita_id }, p.idioma);
  if ("error" in estancia) return estancia;
  const { filas } = p.invitado_id
    ? await invitados(p.visita_id, { id: p.invitado_id })
    : await invitados(p.visita_id, { nombre: p.nombre });
  const persona = p.invitado_id ? filas[0] : undefined;
  const sigue = p.invitado_id ? Boolean(persona) && !rechazado(persona) : filas.some((i) => !rechazado(i));
  return {
    ...estancia,
    nombre: persona ? nombreCompleto(persona) : p.nombre,
    invitadoId: p.invitado_id,
    serial: p.serie,
    vigente: estancia.vigente && sigue,
  };
}

const actualizable = async (serie: string) => ({
  url: servicioWeb,
  token: await tokenDelPase(ajustes.secreto!, serie),
});

function respuestaPkpass(archivo: Bytes, codigo: string, cambiadoEn?: string): Response {
  return new Response(archivo, {
    status: 200,
    headers: {
      "Content-Type": TIPO_PKPASS,
      "Content-Disposition": `attachment; filename="veciyo-${codigo}.pkpass"`,
      "Cache-Control": "no-store",
      ...(cambiadoEn ? { "Last-Modified": new Date(cambiadoEn).toUTCString() } : {}),
      ...CORS,
    },
  });
}

async function enlace(tipo: Plataforma, e: Estancia): Promise<string> {
  const serial = await registrarPase(e, tipo);
  if (tipo === "google") return await enlaceGoogle({ ...e, serial }, ajustes.google!, Date.now());
  const corta = await cerrarLlave(ajustes.secreto!, {
    codigo: e.codigo,
    nombre: e.nombre,
    idioma: e.idioma,
    vence: Date.now() + VIGENCIA_DEL_ENLACE_MS,
  });
  return `${servicioWeb}?llave=${corta}`;
}

async function pkpass(llave: string | null): Promise<Response> {
  if (!ajustes.apple) return json({ error: "Apple Wallet no está configurado" }, 404);
  const e = llave ? await desdeLaLlave(llave) : { error: "Falta la llave", status: 400 };
  if ("error" in e) return json({ error: e.error }, e.status);
  const serial = await registrarPase(e, "apple");
  const archivo = await armarPkpass({ ...e, serial }, ajustes.apple, new Date(), await actualizable(serial));
  return respuestaPkpass(archivo, e.codigo);
}

// ---------------------------------------------------------------------------
// Apple Wallet: el servicio web que llama el iPhone
// ---------------------------------------------------------------------------

async function paseDeApple(serie: string) {
  const { data } = await admin
    .from("pase_wallet")
    .select("id, visita_id, invitado_id, plataforma, serie, nombre, idioma, cambiado_en")
    .eq("plataforma", "apple")
    .eq("serie", serie)
    .maybeSingle();
  return data as PaseEmitido | null;
}

async function servicioDeApple(ruta: RutaDeApple, req: Request): Promise<Response> {
  const apple = ajustes.apple!;
  const vacia = (status: number) => new Response(null, { status });
  if (ruta.tipo === "log") {
    const cuerpo = (await req.json().catch(() => ({}))) as { logs?: unknown };
    console.warn("Apple Wallet:", JSON.stringify(cuerpo.logs ?? []).slice(0, 2000));
    return vacia(200);
  }
  if (ruta.passTypeId !== apple.passTypeId) return vacia(404);

  if (ruta.tipo === "cambiados") {
    const { data, error } = await admin
      .from("dispositivo_wallet")
      .select("pase:pase_id ( serie, cambiado_en )")
      .eq("dispositivo", ruta.dispositivo);
    if (error) return vacia(500);
    const desde = desdeLaMarca(new URL(req.url).searchParams.get("passesUpdatedSince"));
    const cambiados = (data ?? [])
      .map((f) => f.pase)
      .filter((p): p is { serie: string; cambiado_en: string } => Boolean(p))
      .filter((p) => !desde || Date.parse(p.cambiado_en) >= Date.parse(desde));
    if (cambiados.length === 0) return vacia(204);
    const ultimo = Math.max(...cambiados.map((p) => Date.parse(p.cambiado_en)));
    return json({ serialNumbers: cambiados.map((p) => p.serie), lastUpdated: marcaDeCambio(ultimo) }, 200);
  }

  if (!(await tokenValido(ajustes.secreto!, ruta.serie, req.headers.get("Authorization")))) return vacia(401);
  const pase = await paseDeApple(ruta.serie);
  if (!pase) return vacia(401);

  if (ruta.tipo === "registrar") {
    const cuerpo = (await req.json().catch(() => ({}))) as { pushToken?: unknown };
    if (typeof cuerpo.pushToken !== "string" || !/^[0-9A-Fa-f]{16,200}$/.test(cuerpo.pushToken)) return vacia(400);
    const { data: ya } = await admin
      .from("dispositivo_wallet")
      .select("id")
      .eq("pase_id", pase.id)
      .eq("dispositivo", ruta.dispositivo)
      .maybeSingle();
    const { error } = await admin
      .from("dispositivo_wallet")
      .upsert({ pase_id: pase.id, dispositivo: ruta.dispositivo, push_token: cuerpo.pushToken }, { onConflict: "pase_id,dispositivo" });
    if (error) return vacia(500);
    return vacia(ya ? 200 : 201);
  }

  if (ruta.tipo === "baja") {
    const { error } = await admin.from("dispositivo_wallet").delete().eq("pase_id", pase.id).eq("dispositivo", ruta.dispositivo);
    return vacia(error ? 500 : 200);
  }

  const desde = req.headers.get("If-Modified-Since");
  if (desde && Date.parse(desde) >= Math.floor(new Date(pase.cambiado_en).getTime() / 1000) * 1000) return vacia(304);
  const e = await estanciaDelPaseEmitido(pase);
  if ("error" in e) return vacia(e.status === 404 ? 404 : 500);
  const archivo = await armarPkpass(e, apple, new Date(), await actualizable(pase.serie));
  return respuestaPkpass(archivo, e.codigo, pase.cambiado_en);
}

// ---------------------------------------------------------------------------
// La base avisa de un cambio
// ---------------------------------------------------------------------------

/**
 * El cliente con el certificado del Pass Type ID, para hablar con APNs. Si el
 * entorno no deja crearlo, los pases de Apple no reciben aviso (se dice en el
 * resultado) y se actualizan cuando el iPhone vuelva a preguntar.
 */
function pedirConCertificado(): Pedir | string {
  try {
    const cliente = Deno.createHttpClient({
      cert: ajustes.apple!.certificado.replace(/\\n/g, "\n"),
      key: ajustes.apple!.clave.replace(/\\n/g, "\n"),
    });
    return (u, init) => fetch(u, { ...init, client: cliente } as RequestInit);
  } catch (e) {
    return `No se pudo preparar el certificado para APNs: ${e instanceof Error ? e.message : String(e)}`;
  }
}

async function actualizar(visitaId: string) {
  const { data, error } = await admin
    .from("pase_wallet")
    .select("id, visita_id, invitado_id, plataforma, serie, nombre, idioma, cambiado_en")
    .eq("visita_id", visitaId);
  if (error) return json({ error: error.message }, 500);
  const pases = (data ?? []) as PaseEmitido[];
  const resultado = { google: 0, apple: 0, anulados: 0, errores: [] as string[] };
  let tokenGoogle: string | null = null;
  let pedirApns: Pedir | string | null = null;

  for (const p of pases) {
    try {
      const e = await estanciaDelPaseEmitido(p);
      if ("error" in e) {
        resultado.errores.push(`${p.serie}: ${e.error}`);
        continue;
      }
      await admin.from("pase_wallet").update({ nombre: e.nombre, cambiado_en: new Date().toISOString() }).eq("id", p.id);
      if (!e.vigente) resultado.anulados++;

      if (p.plataforma === "google" && ajustes.google) {
        tokenGoogle ??= await tokenDeAccesoGoogle(ajustes.google, Date.now(), fetch);
        await actualizarEnGoogle(e, ajustes.google, tokenGoogle, fetch);
        resultado.google++;
      }
      if (p.plataforma === "apple" && ajustes.apple) {
        pedirApns ??= pedirConCertificado();
        if (typeof pedirApns === "string") {
          resultado.errores.push(pedirApns);
          continue;
        }
        const { data: iphones } = await admin.from("dispositivo_wallet").select("id, push_token").eq("pase_id", p.id);
        for (const iphone of iphones ?? []) {
          const aviso = await avisarAlIphone(iphone.push_token, ajustes.apple.passTypeId, pedirApns);
          if (aviso === "token_invalido") await admin.from("dispositivo_wallet").delete().eq("id", iphone.id);
          else resultado.apple++;
        }
      }
    } catch (e) {
      resultado.errores.push(`${p.serie}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (resultado.errores.length) console.error("pase-wallet actualizar:", resultado.errores.join(" | "));
  return json(resultado, 200);
}

/** Solo la base: se le pide algo que solo el servicio puede pedir (como en `enviar-push`). */
async function esLaBase(autorizacion: string): Promise<boolean> {
  const comoQuienLlama = createClient(url, anon, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  });
  const { error } = await comoQuienLlama.rpc("valor_configuracion", { p_clave: "push_activo" });
  return !error;
}

interface Peticion {
  accion?: "disponibles" | "enlace" | "actualizar";
  tipo?: Plataforma;
  unidadId?: string;
  llave?: string;
  visitaId?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  const previo = responderPreflight(req);
  if (previo) return previo;

  const ruta = rutaDeApple(req.method, new URL(req.url).pathname);
  if (ruta) {
    if (!ajustes.apple || !ajustes.secreto) return new Response(null, { status: 404 });
    return await servicioDeApple(ruta, req);
  }

  if (req.method === "GET") return await pkpass(new URL(req.url).searchParams.get("llave"));
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  let cuerpo: Peticion;
  try {
    cuerpo = await req.json();
  } catch {
    return json({ error: "Cuerpo inválido" }, 400);
  }
  const autorizacion = req.headers.get("Authorization") ?? "";

  if (cuerpo.accion === "disponibles") {
    return json({ google: Boolean(ajustes.google), apple: Boolean(ajustes.apple) }, 200);
  }
  if (cuerpo.accion === "actualizar") {
    if (!(await esLaBase(autorizacion))) return json({ error: "Solo la base pide actualizar los pases" }, 403);
    if (!cuerpo.visitaId || !UUID.test(cuerpo.visitaId)) return json({ error: "Falta la estancia" }, 400);
    return await actualizar(cuerpo.visitaId);
  }
  if (cuerpo.accion !== "enlace") {
    return json({ error: "La acción tiene que ser «disponibles», «enlace» o «actualizar»" }, 400);
  }
  if (cuerpo.tipo !== "google" && cuerpo.tipo !== "apple") {
    return json({ error: "El tipo tiene que ser «google» o «apple»" }, 400);
  }
  if (!ajustes[cuerpo.tipo]) return json({ error: "Ese Wallet no está configurado" }, 404);

  const estancia = cuerpo.llave
    ? await desdeLaLlave(cuerpo.llave)
    : cuerpo.unidadId && /^Bearer\s+\S+/i.test(autorizacion)
      ? await desdeLaSesion(autorizacion, cuerpo.unidadId)
      : { error: "Falta la llave del enlace o la sesión", status: 400 };
  if ("error" in estancia) return json({ error: estancia.error }, estancia.status);

  return json({ url: await enlace(cuerpo.tipo, estancia) }, 200);
});
