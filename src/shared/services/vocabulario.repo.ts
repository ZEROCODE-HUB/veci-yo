// Por el alias y no con ruta relativa: las pruebas de recorrido sustituyen
// ese módulo por un cliente sin React Native, y un `./supabase` se les escapa.
import { supabase } from "@/shared/services/supabase";
import { z } from "zod";
import { VOCABULARIO_DE_SIEMPRE, type Vocabulario } from "@/shared/idioma/vocabulario";

export const esquemaTipoDeConjunto = z.enum(["edificio", "condominio"]);
export const esquemaPalabraDeVivienda = z.enum(["departamento", "apartamento"]);

const esquemaVocabulario = z.object({
  conjunto: esquemaTipoDeConjunto.nullable(),
  vivienda: esquemaPalabraDeVivienda,
});

/**
 * Cómo llama la app al conjunto y a sus viviendas en un edificio
 * (`vocabulario_del_condominio`, 22/12/2026): lo elegido o, para la vivienda,
 * lo de su país. Quien no puede leer el edificio recibe el de siempre.
 */
export async function obtenerVocabulario(condominioId: string): Promise<Vocabulario> {
  const { data, error } = await supabase.rpc("vocabulario_del_condominio", { p_condominio_id: condominioId });
  if (error) throw error;
  const fila = data?.[0];
  return fila ? esquemaVocabulario.parse(fila) : VOCABULARIO_DE_SIEMPRE;
}
