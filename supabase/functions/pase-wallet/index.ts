/**
 * pase-wallet · el QR del huésped temporal en Google Wallet y Apple Wallet
 * (30/12/2026)
 *
 * Tres llamadas:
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
 * Quién tiene derecho al pase, comprobado aquí y no en la pantalla:
 *   · con sesión (la app): `mi_codigo_de_acceso` con la sesión de la persona,
 *     la misma función que pinta su QR. Si a ella no le devuelve código, no hay
 *     pase;
 *   · sin sesión (la web del correo): la llave cifrada que lleva el enlace del
 *     correo de ingreso aprobado (`llaveDelPase.ts`). El código solo no vale:
 *     está en el propio QR, y cualquiera que vea una foto lo tendría.
 *   En los dos casos la estancia tiene que seguir vigente: ni cancelada, ni
 *   finalizada, ni con la salida ya pasada en el reloj del edificio.
 *
 * Se despliega sin comprobar el JWT (`--no-verify-jwt`): la web y Safari
 * llaman sin sesión. La sesión, cuando la hay, se comprueba dentro.
 */
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { CORS, responderPreflight } from "../_compartido/cors.ts";
import { leerAjustesDeWallet } from "../_compartido/wallet/ajustesDeWallet.ts";
import { type EstanciaDelPase, hoyEn } from "../_compartido/wallet/estanciaDelPase.ts";
import { abrirLlave, cerrarLlave } from "../_compartido/wallet/llaveDelPase.ts";
import { armarPkpass, TIPO_PKPASS } from "../_compartido/wallet/paseApple.ts";
import { enlaceGoogle } from "../_compartido/wallet/paseGoogle.ts";

const json = (cuerpo: unknown, status: number) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

/** Lo que tarda en vencer el enlace del `.pkpass` que se le da a la app. */
const VIGENCIA_DEL_ENLACE_MS = 15 * 60 * 1000;

const ajustes = leerAjustesDeWallet((n) => Deno.env.get(n));
const url = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

type Rechazo = { error: string; status: number };

/** La estancia vigente de ese código, con lo que lleva el pase. */
async function estanciaVigente(
  codigo: string,
  idioma: string,
): Promise<Omit<EstanciaDelPase, "nombre"> & { visitaId: string } | Rechazo> {
  const { data: v, error } = await admin
    .from("visita")
    .select("id, codigo_acceso, estado, fecha_desde, fecha_hasta, condominio_id, condominio:condominio_id ( nombre ), unidad:unidad_id ( codigo )")
    .eq("codigo_acceso", codigo.toUpperCase())
    .eq("tipo", "huesped_temporal")
    .not("estado", "in", "(cancelada,finalizada)")
    .maybeSingle();
  if (error) return { error: error.message, status: 500 };
  if (!v?.codigo_acceso || !v.fecha_desde || !v.fecha_hasta) {
    return { error: "Esa estancia no existe o ya terminó", status: 404 };
  }
  const { data: zona, error: errorZona } = await admin.rpc("zona_horaria_del_condominio", {
    p_condominio_id: v.condominio_id,
  });
  if (errorZona || !zona) return { error: errorZona?.message ?? "El edificio no tiene zona horaria", status: 500 };
  if (v.fecha_hasta < hoyEn(zona, Date.now())) {
    return { error: "Esa estancia no existe o ya terminó", status: 404 };
  }
  return {
    visitaId: v.id,
    codigo: v.codigo_acceso,
    condominio: v.condominio?.nombre ?? "",
    unidad: v.unidad?.codigo ?? "",
    fechaDesde: v.fecha_desde,
    fechaHasta: v.fecha_hasta,
    zonaHoraria: zona,
    idioma,
  };
}

const nombreCompleto = (i: { nombre: string; apellidos: string | null }) =>
  [i.nombre, i.apellidos].filter(Boolean).join(" ").trim();

/** Con sesión: el código que la base le da a esa persona y su nombre. */
async function desdeLaSesion(autorizacion: string, unidadId: string): Promise<EstanciaDelPase | Rechazo> {
  const comoLaPersona: SupabaseClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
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
  const estancia = await estanciaVigente(codigo, perfil?.idioma ?? "es");
  if ("error" in estancia) return estancia;

  const { data: invitado, error: errorInvitado } = await admin
    .from("invitado")
    .select("nombre, apellidos")
    .eq("visita_id", estancia.visitaId)
    .eq("usuario_id", quien.user.id)
    .maybeSingle();
  if (errorInvitado) return { error: errorInvitado.message, status: 500 };
  if (!invitado) return { error: "No eres huésped de esta estancia", status: 403 };
  return { ...estancia, nombre: nombreCompleto(invitado) };
}

/**
 * Sin sesión: lo que dice la llave. El correo solo trae el nombre de pila;
 * si en la estancia hay una sola persona adulta con ese nombre, se le pone
 * su apellido.
 */
async function desdeLaLlave(llave: string): Promise<EstanciaDelPase | Rechazo> {
  const abierta = ajustes.secreto ? await abrirLlave(ajustes.secreto, llave, Date.now()) : null;
  if (!abierta) return { error: "Este enlace no vale. Ábrelo otra vez desde el correo.", status: 403 };
  const estancia = await estanciaVigente(abierta.codigo, abierta.idioma);
  if ("error" in estancia) return estancia;

  const { data: mismos } = await admin
    .from("invitado")
    .select("nombre, apellidos")
    .eq("visita_id", estancia.visitaId)
    .eq("es_menor", false)
    .eq("nombre", abierta.nombre);
  const nombre = mismos?.length === 1 ? nombreCompleto(mismos[0]) : abierta.nombre;
  return { ...estancia, nombre };
}

async function enlace(tipo: "google" | "apple", e: EstanciaDelPase): Promise<string> {
  if (tipo === "google") return await enlaceGoogle(e, ajustes.google!, Date.now());
  const corta = await cerrarLlave(ajustes.secreto!, {
    codigo: e.codigo,
    nombre: e.nombre,
    idioma: e.idioma,
    vence: Date.now() + VIGENCIA_DEL_ENLACE_MS,
  });
  return `${url}/functions/v1/pase-wallet?llave=${corta}`;
}

async function pkpass(llave: string | null): Promise<Response> {
  if (!ajustes.apple) return json({ error: "Apple Wallet no está configurado" }, 404);
  const e = llave ? await desdeLaLlave(llave) : { error: "Falta la llave", status: 400 };
  if ("error" in e) return json({ error: e.error }, e.status);
  const archivo = await armarPkpass(e, ajustes.apple, new Date());
  return new Response(archivo, {
    status: 200,
    headers: {
      "Content-Type": TIPO_PKPASS,
      "Content-Disposition": `attachment; filename="veciyo-${e.codigo}.pkpass"`,
      "Cache-Control": "no-store",
      ...CORS,
    },
  });
}

interface Peticion {
  accion?: "disponibles" | "enlace";
  tipo?: "google" | "apple";
  unidadId?: string;
  llave?: string;
}

Deno.serve(async (req: Request) => {
  const previo = responderPreflight(req);
  if (previo) return previo;
  if (req.method === "GET") return await pkpass(new URL(req.url).searchParams.get("llave"));
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  let cuerpo: Peticion;
  try {
    cuerpo = await req.json();
  } catch {
    return json({ error: "Cuerpo inválido" }, 400);
  }

  if (cuerpo.accion === "disponibles") {
    return json({ google: Boolean(ajustes.google), apple: Boolean(ajustes.apple) }, 200);
  }
  if (cuerpo.accion !== "enlace") return json({ error: "La acción tiene que ser «disponibles» o «enlace»" }, 400);
  if (cuerpo.tipo !== "google" && cuerpo.tipo !== "apple") {
    return json({ error: "El tipo tiene que ser «google» o «apple»" }, 400);
  }
  if (!ajustes[cuerpo.tipo]) return json({ error: "Ese Wallet no está configurado" }, 404);

  const autorizacion = req.headers.get("Authorization") ?? "";
  const estancia = cuerpo.llave
    ? await desdeLaLlave(cuerpo.llave)
    : cuerpo.unidadId && /^Bearer\s+\S+/i.test(autorizacion)
      ? await desdeLaSesion(autorizacion, cuerpo.unidadId)
      : { error: "Falta la llave del enlace o la sesión", status: 400 };
  if ("error" in estancia) return json({ error: estancia.error }, estancia.status);

  return json({ url: await enlace(cuerpo.tipo, estancia) }, 200);
});
