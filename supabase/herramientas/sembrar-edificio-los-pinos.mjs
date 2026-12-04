/**
 * Siembra «Edificio Los Pinos», un edificio de **Perú** pedido por el cliente
 * el 04/12/2026 para probar la app fuera de Colombia (sin TRA ni SIRE).
 *
 * Vive en la base de producción, como los demás de prueba, así que:
 *
 *   · **es aditivo**: solo inserta. Lo que ya existe con el mismo id no se
 *     toca (`ignoreDuplicates`), y nunca hay un `update` --uno de cero filas
 *     responde éxito sin haber hecho nada (AGENTS.md, «Un `update` de cero
 *     filas no es un error»)--;
 *   · los ids van escritos aquí, para poder retirarlo entero;
 *   · el nombre **no** lleva la marca `[prueba]`: es lo que el cliente pidió
 *     ver, y aunque `limpieza-global.ts` no barre edificios, sí barre lo que se
 *     crea dentro con esa marca.
 *
 * Crea la cuenta del administrador (con su perfil), el edificio con una torre,
 * su portería y dos viviendas, y le da al administrador también la 101 como
 * propietario no residente con la renta corta activa: así puede recorrer la
 * configuración, el plan y las reservas de huéspedes. La contraseña es la de
 * todas las cuentas `@veciyo.test`.
 *
 *   node supabase/herramientas/sembrar-edificio-los-pinos.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RAIZ = resolve(import.meta.dirname, "..", "..");

/** `.env.local`, que es donde viven la url y la clave de servicio. */
function entorno() {
  const texto = readFileSync(join(RAIZ, ".env.local"), "utf-8");
  const salida = {};
  for (const linea of texto.split("\n")) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith("#")) continue;
    const corte = limpia.indexOf("=");
    if (corte < 0) continue;
    salida[limpia.slice(0, corte)] = limpia.slice(corte + 1).trim();
  }
  return salida;
}

const env = entorno();
const admin = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CLAVE = "Prueba123!";
const CORREO = "admin.lospinos@veciyo.test";
const NOMBRE = "Lucía";
const APELLIDO = "Paredes";

const IDS = {
  condominio: "f1000000-0000-4000-8000-000000000000",
  torre: "f1000000-0000-4000-8000-000000000001",
  porteria: "f1000000-0000-4000-8000-000000000002",
  unidad101: "f1000000-0000-4000-8000-000000000101",
  unidad102: "f1000000-0000-4000-8000-000000000102",
  suscripcion101: "f1000000-0000-4000-8000-000000000201",
  membresiaAdministrador: "f1000000-0000-4000-8000-000000000301",
  membresiaPropietario101: "f1000000-0000-4000-8000-000000000302",
};

/** Crea la cuenta si no existe y devuelve su id. */
async function cuenta() {
  const { data: lista, error: errorLista } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (errorLista) throw errorLista;
  const ya = lista.users.find((u) => u.email === CORREO);
  if (ya) {
    console.log(`  ya existia: ${CORREO}`);
    return ya.id;
  }
  const { data, error } = await admin.auth.admin.createUser({
    email: CORREO,
    password: CLAVE,
    email_confirm: true,
  });
  if (error) throw error;
  console.log(`  creada: ${CORREO}`);
  return data.user.id;
}

/** Inserta la fila si no hay ninguna con ese id; si la hay, no la toca. */
async function poner(tabla, fila) {
  const { error } = await admin.from(tabla).upsert(fila, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw new Error(`${tabla}: ${error.message}`);
  const { data, error: errorLeer } = await admin.from(tabla).select("id").eq("id", fila.id).maybeSingle();
  if (errorLeer) throw new Error(`${tabla}: ${errorLeer.message}`);
  if (!data) throw new Error(`${tabla}: la fila ${fila.id} no quedo escrita`);
  console.log(`  ${tabla}: ${fila.id}`);
}

async function main() {
  console.log("Cuenta:");
  const usuario = await cuenta();
  console.log(`  auth.users: ${usuario}`);
  await poner("perfil", { id: usuario, nombre: NOMBRE, apellido: APELLIDO, codigo_pais: "PE" });

  console.log("Edificio:");
  await poner("condominio", {
    id: IDS.condominio,
    nombre: "Edificio Los Pinos",
    direccion: "Av. Los Pinos 456",
    ciudad: "Lima",
    pais: "PE",
    codigo_pais: "PE",
    moneda: "PEN",
    zona_horaria: "America/Lima",
  });
  await poner("torre", { id: IDS.torre, condominio_id: IDS.condominio, numero: 1, nombre: "Torre A", pisos: 5 });
  await poner("porteria", {
    id: IDS.porteria,
    condominio_id: IDS.condominio,
    nombre: "Portería principal",
    tipo: "entrada_principal",
  });
  for (const [id, codigo] of [
    [IDS.unidad101, "101"],
    [IDS.unidad102, "102"],
  ]) {
    await poner("unidad", {
      id,
      condominio_id: IDS.condominio,
      torre_id: IDS.torre,
      codigo,
      piso: 1,
      estado: "aceptado",
    });
  }

  console.log("Membresias:");
  await poner("membresia_condominio", {
    id: IDS.membresiaAdministrador,
    condominio_id: IDS.condominio,
    usuario_id: usuario,
    rol: "administrador",
    nombre: `${NOMBRE} ${APELLIDO}`,
    activo: true,
  });
  await poner("membresia_unidad", {
    id: IDS.membresiaPropietario101,
    unidad_id: IDS.unidad101,
    usuario_id: usuario,
    nombre: `${NOMBRE} ${APELLIDO}`,
    rol: "propietario",
    es_anfitrion_primario: true,
    es_admin_primario: true,
    es_residente: false,
    puede_acceder: true,
    activo: true,
    codigo_pais: "PE",
  });

  console.log("Renta corta de la 101:");
  await poner("suscripcion_renta_corta", {
    id: IDS.suscripcion101,
    unidad_id: IDS.unidad101,
    estado: "activa",
    iniciada_en: "2026-12-04",
    max_huespedes: 4,
    estancia_minima_noches: 1,
  });

  console.log("\nListo: «Edificio Los Pinos» (Perú) con su administrador.");
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
