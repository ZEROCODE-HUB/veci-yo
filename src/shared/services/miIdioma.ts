import { supabase } from "./supabase";

/**
 * El idioma de la cuenta: en el que le llegan los avisos al celular y los
 * correos. Lo escribe la app con el que se está usando.
 */
export async function guardarMiIdioma(usuarioId: string, codigo: string): Promise<void> {
  const { error } = await supabase
    .from("perfil")
    .update({ idioma: codigo })
    .eq("id", usuarioId)
    .neq("idioma", codigo);
  if (error) throw error;
}
