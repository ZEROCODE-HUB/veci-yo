import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  entrarComo,
  isoEnDias,
  paquetesComprados,
  retirarEstancia,
  salir,
  servicio,
  supabase,
  tamanoDelPaquete,
} from "./cliente";
import { comprarPaqueteVerificaciones } from "@/features/visitas/services/visitas.repo";

/**
 * Recorrido: las verificaciones de antecedentes con cupo del mes (01/12/2026).
 *
 * El cliente: «que igual tenga un cupo como los otros» (la TRA y el SIRE).
 *   · las incluidas se cuentan **por mes**: una de otro mes no gasta el de hoy;
 *   · una consulta que falló en el proveedor no gasta;
 *   · los extra no vencen: un paquete con fecha pasada sigue contando, y uno
 *     comprado hoy nace sin fecha.
 *
 * Se mira con la sesión de la anfitriona de la 102, por `consumo_verificaciones`,
 * que es lo que lee su pantalla. Las filas las trae la prueba con la clave de
 * servicio y se las lleva.
 */

const U102 = "44444444-4444-4444-4444-444444444443";
const paquetes = paquetesComprados(U102);
const ANFITRIONA = "vecino@veciyo.test"; // Sofía
const MARCA = "[prueba] antecedentes con cupo del mes";

let estancia = "";
const invitados: string[] = [];
let periodoId = "";

interface Consumo {
  incluidas: number;
  suscritas_usadas: number;
  suplementarias: number;
  suplementarias_usadas: number;
  vencimiento_suplementarias: string | null;
}

async function consumo(): Promise<Consumo> {
  const { data, error } = await supabase.rpc("consumo_verificaciones", { p_unidad_id: U102 });
  if (error) throw new Error(error.message);
  return (data as Consumo[])[0];
}

async function nuevoInvitado(n: number): Promise<string> {
  const { data, error } = await servicio
    .from("invitado")
    .insert({ visita_id: estancia, nombre: `${MARCA} ${n}`, es_titular: n === 0, orden: n })
    .select("id")
    .single();
  if (error) throw new Error(`No se pudo crear el huésped: ${error.message}`);
  invitados.push(data!.id);
  return data!.id;
}

/** Una verificación «de la cuota», hecha cuando se diga. */
async function verificacionDelCupo(invitadoId: string, cuando: Date, resultado = "aprobada") {
  const { error } = await servicio.from("verificacion_antecedentes").insert({
    invitado_id: invitadoId,
    unidad_id: U102,
    origen: "paquete_base",
    periodo_id: periodoId,
    proveedor: MARCA,
    resultado,
    ejecutada_en: cuando.toISOString(),
  });
  if (error) throw new Error(`No se pudo crear la verificación: ${error.message}`);
}

beforeAll(async () => {
  const { data: viejas } = await servicio.from("visita").select("id").eq("anotaciones_ingreso", MARCA);
  for (const vieja of viejas ?? []) await retirarEstancia(vieja.id);
  await servicio.from("paquete_verificaciones").delete().eq("referencia", MARCA);

  const { data: e, error: errorE } = await servicio
    .from("visita")
    .insert({
      condominio_id: "11111111-1111-1111-1111-111111111111",
      unidad_id: U102,
      tipo: "huesped_temporal",
      estado: "programada",
      fecha_desde: isoEnDias(260),
      fecha_hasta: isoEnDias(262),
      anotaciones_ingreso: MARCA,
    })
    .select("id")
    .single();
  if (errorE) throw new Error(`No se pudo crear la estancia: ${errorE.message}`);
  estancia = e!.id;

  const { data: s } = await servicio.from("suscripcion_renta_corta").select("id").eq("unidad_id", U102).single();
  const { data: p, error: errorP } = await servicio
    .from("periodo_suscripcion")
    .select("id")
    .eq("suscripcion_id", s!.id)
    .order("desde", { ascending: false })
    .limit(1)
    .single();
  if (errorP) throw new Error(`La 102 no tiene periodo: ${errorP.message}`);
  periodoId = p.id;

  await entrarComo(ANFITRIONA);
});

afterAll(async () => {
  await salir();
  await paquetes.borrar();
  await servicio.from("paquete_verificaciones").delete().eq("referencia", MARCA);
  if (estancia) {
    const { error } = await retirarEstancia(estancia);
    if (error) throw new Error(`No se pudo retirar la estancia: ${error.message}`);
  }
});

describe("el cupo de verificaciones es del mes", () => {
  it("una verificación de este mes gasta cupo (el control)", async () => {
    const antes = await consumo();
    await verificacionDelCupo(await nuevoInvitado(0), new Date());
    expect((await consumo()).suscritas_usadas).toBe(antes.suscritas_usadas + 1);
  });

  it("una del mes pasado no gasta el de este", async () => {
    const antes = await consumo();
    // 40 días atrás es siempre otro mes.
    await verificacionDelCupo(await nuevoInvitado(1), new Date(Date.now() - 40 * 86400000));
    expect((await consumo()).suscritas_usadas).toBe(antes.suscritas_usadas);
  });

  it("una que falló en el proveedor no gasta", async () => {
    const antes = await consumo();
    await verificacionDelCupo(await nuevoInvitado(2), new Date(), "error_proveedor");
    expect((await consumo()).suscritas_usadas).toBe(antes.suscritas_usadas);
  });
});

describe("los extra vencen a los 90 días (14/12/2026)", () => {
  it("un paquete con la fecha ya pasada deja de contar", async () => {
    const antes = await consumo();
    const { error } = await servicio
      .from("paquete_verificaciones")
      .insert({ unidad_id: U102, cantidad: 3, referencia: MARCA, vence_en: "2020-01-01" });
    if (error) throw new Error(error.message);
    expect((await consumo()).suplementarias).toBe(antes.suplementarias);
  });

  it("uno comprado por su botón nace con fecha, y es la que se enseña", async () => {
    // Desde el 14/12/2026 los extra vencen a los 90 días (antes no vencían).
    const tamano = await tamanoDelPaquete();
    const antes = await consumo();
    const id = await paquetes.comprar(() =>
      comprarPaqueteVerificaciones({ unidadId: U102, cantidad: tamano, referencia: MARCA }),
    );
    const despues = await consumo();
    expect(despues.suplementarias).toBe(antes.suplementarias + tamano);
    const { data } = await servicio.from("paquete_verificaciones").select("vence_en").eq("id", id).single();
    expect(data!.vence_en).toBeTruthy();
    expect(despues.vencimiento_suplementarias! <= data!.vence_en!).toBe(true);
  });
});
