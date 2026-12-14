import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  conEstanciaVigente,
  enDias,
  entrarComo,
  retirarEstancia,
  salir,
  servicio,
  supabase,
  ventanaDe,
} from "./cliente";
import { crearVisita } from "@/features/visitas/services/visitas.repo";
import { crearReserva } from "@/features/zonas/services/zonas.repo";

/**
 * Recorrido: el huésped antes del check-in (14/12/2026, Mijael).
 *
 * Hasta que la portería marca su entrada, el huésped ve su alojamiento y los
 * reglamentos, y nada más: ni la contraseña del wifi, ni sus paquetes, ni
 * puede registrar visitas, reservar una zona o leer los anuncios para
 * huéspedes. La pantalla los apaga, pero la API se puede llamar sin pasar por
 * ella, así que lo que se comprueba aquí es la base.
 *
 * Cada caso tiene sus dos mitades sobre la **misma** persona y los mismos
 * datos: antes del check-in no, y después del check-in sí. Sin la segunda, un
 * «no» pasaría igual con la regla rota por otro lado (sin wifi, sin zona…).
 *
 * Tomás es huésped de la 102 sin estancia enlazada: el recorrido le crea una
 * estancia `programada` con su titular enlazado a su cuenta, y la entrada se
 * marca con `invitado.llego`, que es lo que pone la portería.
 */

const V = ventanaDe("huesped-antes-del-checkin");
const CONDOMINIO = "11111111-1111-1111-1111-111111111111";
const U102 = "44444444-4444-4444-4444-444444444443";
const HUESPED = "nuevo.inquilino@veciyo.test";
const ANFITRIONA = "vecino@veciyo.test";
const ADMIN = "admin@veciyo.test";
const CLAVE_WIFI = "clave-wifi-de-prueba";
const MARCA = "[prueba] antes del check-in";

let tomas = "";
let estancia = "";
let titular = "";
let paquete = "";
let anuncio = "";
let zona = "";
let membresia: { id: string; puede_registrar_visitas: boolean } | null = null;
const visitasDeTomas: string[] = [];
const reservasDeTomas: string[] = [];
let devolverEstancia: () => Promise<void> = async () => {};

async function marcarEntrada(llego: boolean) {
  const { error } = await servicio.from("invitado").update({ llego }).eq("id", titular);
  if (error) throw new Error(error.message);
}

beforeAll(async () => {
  devolverEstancia = await conEstanciaVigente(U102, [HUESPED]);
  tomas = await entrarComo(HUESPED);
  await salir();

  // Lo que haya dejado una corrida anterior que murió a medias.
  await servicio.from("correspondencia").delete().eq("descripcion", MARCA);
  await servicio.from("publicacion").delete().eq("titulo", MARCA);

  // El wifi con clave: sin ella, «no la ve» pasaría por la razón equivocada.
  await entrarComo(ANFITRIONA);
  const wifi = await supabase.rpc("guardar_alojamiento", { p_unidad_id: U102, p_wifi_password: CLAVE_WIFI });
  if (wifi.error) throw new Error(wifi.error.message);
  estancia = await crearVisita({
    condominioId: CONDOMINIO,
    unidadId: U102,
    tipo: "huesped_temporal",
    fechaDesde: enDias(V + 2),
    fechaHasta: enDias(V + 5),
    anotacionesIngreso: MARCA,
    invitados: [{ nombre: `${MARCA} titular`, documentoNumero: "93140001", tipoDocumento: "cedula_ciudadania" }],
  });
  const { data: zonas } = await supabase
    .from("zona_comun")
    .select("id, cupos_simultaneos")
    .eq("condominio_id", CONDOMINIO)
    .eq("activa", true)
    .eq("permite_estancia_corta", true)
    .eq("permite_estancia_larga", true)
    .order("cupos_simultaneos", { ascending: false })
    .limit(1);
  zona = zonas?.[0]?.id ?? "";
  await salir();

  const { data: inv } = await servicio.from("invitado").select("id").eq("visita_id", estancia).single();
  titular = inv!.id;
  await servicio.from("invitado").update({ usuario_id: tomas }).eq("id", titular);

  // La 102 pide aprobar a cada huésped para registrar visitas: Tomás lo tiene.
  const { data: m } = await servicio
    .from("membresia_unidad")
    .select("id, puede_registrar_visitas")
    .eq("unidad_id", U102)
    .eq("usuario_id", tomas)
    .eq("rol", "huesped_temporal")
    .eq("activo", true)
    .limit(1)
    .single();
  membresia = m;
  await servicio.from("membresia_unidad").update({ puede_registrar_visitas: true }).eq("id", m!.id);

  const { data: paq, error: e1 } = await servicio
    .from("correspondencia")
    // El huésped lo pone la base por el documento del destinatario (`correspondencia_para_el_huesped`).
    .insert({ condominio_id: CONDOMINIO, unidad_id: U102, destinatario_documento: "93140001", descripcion: MARCA })
    .select("id")
    .single();
  if (e1) throw new Error(e1.message);
  paquete = paq!.id;
  const { data: suyo } = await servicio.from("correspondencia").select("huesped_id").eq("id", paquete).single();
  if (suyo?.huesped_id !== tomas) throw new Error("El paquete de prueba no quedó a nombre de Tomás");

  const admin = await entrarComo(ADMIN);
  await salir();
  const { data: pub, error: e2 } = await servicio
    .from("publicacion")
    .insert({
      condominio_id: CONDOMINIO,
      categoria: "administracion",
      titulo: MARCA,
      tipo: "anuncio",
      creada_por: admin,
      para_propietarios: false,
      para_residentes: false,
      para_huespedes: true,
    })
    .select("id")
    .single();
  if (e2) throw new Error(e2.message);
  anuncio = pub!.id;
});

afterAll(async () => {
  await salir();
  if (membresia) {
    await servicio
      .from("membresia_unidad")
      .update({ puede_registrar_visitas: membresia.puede_registrar_visitas })
      .eq("id", membresia.id);
  }
  if (reservasDeTomas.length) await servicio.from("reserva_zona").delete().in("id", reservasDeTomas);
  for (const id of visitasDeTomas) await retirarEstancia(id);
  if (paquete) await servicio.from("correspondencia").delete().eq("id", paquete);
  if (anuncio) {
    await servicio.from("notificacion").delete().eq("entidad_id", anuncio);
    const { error } = await servicio.from("publicacion").delete().eq("id", anuncio);
    if (error) throw new Error(`No se pudo borrar el anuncio: ${error.message}`);
  }
  if (estancia) {
    const { error } = await retirarEstancia(estancia);
    if (error) throw new Error(`No se pudo retirar la estancia: ${error.message}`);
  }
  await devolverEstancia();
});

describe("el huésped antes del check-in", () => {
  it("la base sabe que espera el check-in, y deja de esperarlo al marcar la entrada", async () => {
    await marcarEntrada(false);
    await entrarComo(HUESPED);
    expect((await supabase.rpc("huesped_espera_el_checkin", { p_unidad_id: U102 })).data).toBe(true);
    await marcarEntrada(true);
    expect((await supabase.rpc("huesped_espera_el_checkin", { p_unidad_id: U102 })).data).toBe(false);
    await salir();
  });

  it("no recibe la contraseña del wifi; la de la puerta, que necesita para entrar, sí", async () => {
    await marcarEntrada(false);
    await entrarComo(HUESPED);
    const antes = await supabase.rpc("credenciales_alojamiento", { p_unidad_id: U102 });
    expect(antes.error).toBeNull();
    expect((antes.data ?? [])[0]?.wifi_password ?? null).toBeNull();

    await marcarEntrada(true);
    const despues = await supabase.rpc("credenciales_alojamiento", { p_unidad_id: U102 });
    expect((despues.data ?? [])[0]?.wifi_password).toBe(CLAVE_WIFI);
    await salir();
  });

  it("no ve sus paquetes hasta ingresar", async () => {
    await marcarEntrada(false);
    await entrarComo(HUESPED);
    const antes = await supabase.from("correspondencia").select("id").eq("id", paquete);
    expect(antes.data ?? []).toHaveLength(0);

    await marcarEntrada(true);
    const despues = await supabase.from("correspondencia").select("id").eq("id", paquete);
    expect(despues.data ?? []).toHaveLength(1);
    await salir();
  });

  it("no lee los anuncios para huéspedes hasta ingresar", async () => {
    await marcarEntrada(false);
    await entrarComo(HUESPED);
    const antes = await supabase.from("publicacion").select("id").eq("id", anuncio);
    expect(antes.data ?? []).toHaveLength(0);

    await marcarEntrada(true);
    const despues = await supabase.from("publicacion").select("id").eq("id", anuncio);
    expect(despues.data ?? []).toHaveLength(1);
    await salir();
  });

  it("no registra visitas hasta ingresar", async () => {
    const nueva = (n: number) =>
      crearVisita({
        condominioId: CONDOMINIO,
        unidadId: U102,
        tipo: "amigos",
        fechaDesde: enDias(V + 3),
        anotacionesIngreso: MARCA,
        invitados: [{ nombre: `${MARCA} amigo ${n}`, documentoNumero: `9314010${n}`, tipoDocumento: "cedula_ciudadania" }],
      });

    await marcarEntrada(false);
    await entrarComo(HUESPED);
    await expect(nueva(1)).rejects.toThrow(/row-level security|permission/i);

    await marcarEntrada(true);
    const id = await nueva(2);
    visitasDeTomas.push(id);
    expect(id).toBeTruthy();
    await salir();
  });

  it("no reserva una zona común hasta ingresar", async () => {
    expect(zona).not.toBe("");
    const reservar = (hora: string) =>
      crearReserva({
        zonaId: zona,
        unidadId: U102,
        fecha: enDias(1),
        horaInicio: hora,
        horaFin: `${String(Number(hora.slice(0, 2)) + 1).padStart(2, "0")}:00`,
        comentarios: MARCA,
        aceptaReglamento: true,
      });

    await marcarEntrada(false);
    await entrarComo(HUESPED);
    await expect(reservar("20:00")).rejects.toThrow(/row-level security|permission/i);

    await marcarEntrada(true);
    const hecha = await reservar("21:00");
    reservasDeTomas.push(hecha.id);
    expect(hecha.id).toBeTruthy();
    await salir();
  });
});
