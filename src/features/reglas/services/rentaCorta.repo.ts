import { tx } from "@/shared/idioma";
import { supabase } from "@/shared/services/supabase";
import { equipamientoDeLaFila } from "@/shared/utils";
import type { DepartamentoRentaCorta } from "../types/reglas";

/**
 * Unidades habilitadas para renta corta.
 *
 * Venían de tres departamentos inventados con la misma responsable repetida y
 * tres teléfonos peruanos fijos. Salen de `unidades_renta_corta`, que junta la
 * suscripción con quién responde por la unidad y decide en la base si los
 * teléfonos se devuelven o no (migración 20260922130000).
 */
export async function obtenerUnidadesRentaCorta(params: {
  condominioId: string;
  /**
   * Si se consulta con rol de administración o portería. Lo decide el rol
   * activo, no la identidad: quien administra el condominio y ademas vive en
   * él no debe ver los contactos de sus vecinos mientras opera como
   * propietario (regla 8 de AGENTS.md). Pedirlo en `true` no da privilegios
   * que no se tengan: la función lo sigue comprobando.
   */
  comoPersonal: boolean;
}): Promise<DepartamentoRentaCorta[]> {
  const { data, error } = await supabase.rpc("unidades_renta_corta", {
    p_condominio_id: params.condominioId,
    p_como_personal: params.comoPersonal,
  });

  if (error) throw error;

  return (data ?? []).map((fila) => ({
    id: fila.unidad_id,
    // La base devuelve el código en null cuando la unidad pidió ocultarlo a
    // los demás residentes; la tarjeta ya sabía mostrar "(oculto)".
    ocultarNumero: fila.codigo === null,
    departamento: fila.codigo ? tx`Depto ${fila.codigo}` : tx("Departamento (oculto)"),
    torre: `Torre ${fila.torre_numero}`,
    piso: String(fila.piso ?? ""),
    // El "responsable" de la tarjeta es el anfitrión: quien recibe huéspedes.
    responsable: fila.anfitrion ?? fila.propietario ?? "Sin asignar",
    estado: fila.estado,
    administrador: fila.administrador ?? "",
    anfitrion: fila.anfitrion ?? "",
    propietario: fila.propietario ?? "",
    // Si la unidad pidió ocultar el contacto, la base devuelve null y el botón
    // de llamar no aparece: antes existía la bandera y no la miraba nadie.
    telAdmin: fila.administrador_tel ?? undefined,
    telAnfitrion: fila.anfitrion_tel ?? undefined,
    telPropietario: fila.propietario_tel ?? undefined,
    mascotas: fila.permite_mascotas,
    cumplimiento: equipamientoDeLaFila(fila),
    verificadaEn: fila.verificada_en,
    verificadaPor: fila.verificada_por_nombre,
  }));
}

/**
 * La administración deja constancia de que subió a comprobar el equipamiento
 * declarado, o retira esa constancia con `verificada: false`.
 *
 * Quién puede hacerlo lo decide la base y no esta llamada: la función
 * comprueba `es_admin_condominio` por dentro, porque escribe dos columnas que
 * ninguna política deja tocar a nadie --empezando por el anfitrión, que es el
 * interesado--. La pantalla esconde el botón; eso es comodidad, no el límite.
 */
export async function verificarEquipamiento(params: {
  unidadId: string;
  verificada: boolean;
}): Promise<void> {
  const { error } = await supabase.rpc("verificar_equipamiento", {
    p_unidad_id: params.unidadId,
    p_verificada: params.verificada,
  });

  if (error) throw error;
}
