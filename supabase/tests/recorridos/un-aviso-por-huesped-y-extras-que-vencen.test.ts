import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { enDias, entrarComo, retirarEstancia, salir, servicio, supabase, ventanaDe } from "./cliente";
import { crearVisita } from "@/features/visitas/services/visitas.repo";

/**
 * Dos arreglos del 14/12/2026 sobre las verificaciones de antecedentes.
 *
 * 1. «Un huésped necesita tu aprobación» llegó tres veces por el mismo
 *    huésped: cada «Volver a consultar» pasaba la fila de `error_proveedor` a
 *    `pendiente` y de vuelta, y el disparador avisaba en cada vuelta. Ahora
 *    avisa una vez por resultado; un resultado distinto sí vuelve a avisar.
 * 2. Las verificaciones extra vencen a los `verificaciones_paquete_dias` (90)
 *    días de comprarlas, y lo vencido deja de contar.
 */

const V = ventanaDe("un-aviso-por-huesped-y-extras-que-vencen");
const CONDOMINIO = "11111111-1111-1111-1111-111111111111";
const U102 = "44444444-4444-4444-4444-444444444443";
const ANFITRIONA = "vecino@veciyo.test";
const MARCA = "[prueba] un aviso por huesped";

let estancia = "";
let invitado = "";
const paquetes: string[] = [];

async function avisos(): Promise<number> {
  const { count, error } = await servicio
    .from("notificacion")
    .select("id", { count: "exact", head: true })
    .eq("entidad_id", estancia)
    .eq("tipo", "verificacion_requiere_revision");
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function pasarA(resultado: "pendiente" | "error_proveedor" | "rechazada") {
  const { error } = await servicio.from("verificacion_antecedentes").update({ resultado }).eq("invitado_id", invitado);
  if (error) throw new Error(error.message);
}

beforeAll(async () => {
  await entrarComo(ANFITRIONA);
  estancia = await crearVisita({
    condominioId: CONDOMINIO,
    unidadId: U102,
    tipo: "huesped_temporal",
    fechaDesde: enDias(V + 2),
    fechaHasta: enDias(V + 4),
    anotacionesIngreso: MARCA,
    invitados: [{ nombre: `${MARCA} titular`, documentoNumero: "93150001", tipoDocumento: "cedula_ciudadania" }],
  });
  await salir();
  const { data } = await servicio.from("invitado").select("id").eq("visita_id", estancia).single();
  invitado = data!.id;
});

afterAll(async () => {
  await salir();
  if (paquetes.length) {
    const { error } = await servicio.from("paquete_verificaciones").delete().in("id", paquetes);
    if (error) throw new Error(`No se pudieron borrar los paquetes: ${error.message}`);
  }
  if (invitado) await servicio.from("verificacion_antecedentes").delete().eq("invitado_id", invitado);
  if (estancia) {
    await servicio.from("notificacion").delete().eq("entidad_id", estancia);
    const { error } = await retirarEstancia(estancia);
    if (error) throw new Error(`No se pudo retirar la estancia: ${error.message}`);
  }
});

describe("«Un huésped necesita tu aprobación»", () => {
  it("llega una vez aunque se reintente la consulta, y otra si el resultado cambia", async () => {
    const { error } = await servicio.rpc("anotar_verificacion", {
      p_invitado_id: invitado,
      p_proveedor: "tusdatos",
      p_resultado: "error_proveedor",
    });
    expect(error).toBeNull();
    const primero = await avisos();
    // Control: el primer fallo sí avisa (a quien configura la 102).
    expect(primero).toBeGreaterThan(0);

    // Dos «Volver a consultar» que vuelven a fallar: nada nuevo.
    await pasarA("pendiente");
    await pasarA("error_proveedor");
    await pasarA("pendiente");
    await pasarA("error_proveedor");
    expect(await avisos()).toBe(primero);

    // Un resultado distinto es otra noticia: avisa otra vez.
    await pasarA("rechazada");
    expect(await avisos()).toBe(primero * 2);
  });
});

describe("las verificaciones extra", () => {
  it("vencen a los 90 días de comprarlas, y lo vencido deja de contar", async () => {
    const { data: tamano } = await servicio
      .from("configuracion_plataforma")
      .select("valor")
      .eq("clave", "verificaciones_paquete_tamano")
      .single();
    await entrarComo(ANFITRIONA);
    const antes = (await supabase.rpc("consumo_verificaciones", { p_unidad_id: U102 })).data?.[0];
    const compra = await supabase.rpc("comprar_paquete_verificaciones", {
      p_unidad_id: U102,
      p_cantidad: Number(tamano!.valor),
    });
    expect(compra.error).toBeNull();
    paquetes.push(compra.data as string);

    const { data: fila } = await servicio
      .from("paquete_verificaciones")
      .select("vence_en, comprado_en, cantidad")
      .eq("id", compra.data as string)
      .single();
    const dias = Math.round(
      (Date.parse(`${fila!.vence_en}T00:00:00Z`) - Date.parse(`${fila!.comprado_en.slice(0, 10)}T00:00:00Z`)) / 86_400_000,
    );
    // El día de compra es el del edificio; el `comprado_en` es UTC: ±1.
    expect(Math.abs(dias - 90)).toBeLessThanOrEqual(1);

    const conElNuevo = (await supabase.rpc("consumo_verificaciones", { p_unidad_id: U102 })).data?.[0];
    expect(conElNuevo!.suplementarias).toBe((antes?.suplementarias ?? 0) + fila!.cantidad);
    expect(conElNuevo!.vencimiento_suplementarias).not.toBeNull();

    // Vencido: deja de sumar.
    await servicio.from("paquete_verificaciones").update({ vence_en: "2000-01-01" }).eq("id", compra.data as string);
    const vencido = (await supabase.rpc("consumo_verificaciones", { p_unidad_id: U102 })).data?.[0];
    expect(vencido!.suplementarias).toBe(antes?.suplementarias ?? 0);
    await salir();
  });
});
