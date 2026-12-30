import { tx } from "@/shared/idioma";
import { motivoDeLaFuncion } from "@/shared/services/errorDeFuncion";
import { supabase } from "@/shared/services/supabase";

/**
 * El QR de la estancia en Google Wallet y Apple Wallet (30/12/2026). Lo arma
 * la función `pase-wallet`, que comprueba con la sesión que la persona tiene
 * ese QR (la misma `mi_codigo_de_acceso` que lo pinta).
 */
export type TipoDeWallet = "google" | "apple";

export interface WalletsDisponibles {
  google: boolean;
  apple: boolean;
}

const APAGADOS: WalletsDisponibles = { google: false, apple: false };

/** Qué Wallet tiene sus credenciales puestas. Si no se sabe, ninguno. */
export async function walletsDisponibles(): Promise<WalletsDisponibles> {
  const { data, error } = await supabase.functions.invoke("pase-wallet", {
    body: { accion: "disponibles" },
  });
  if (error || !data) return APAGADOS;
  const d = data as Partial<WalletsDisponibles>;
  return { google: d.google === true, apple: d.apple === true };
}

/** El enlace para guardar el pase de la estancia de quien pregunta en esa vivienda. */
export async function enlaceDelPase(tipo: TipoDeWallet, unidadId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke("pase-wallet", {
    body: { accion: "enlace", tipo, unidadId },
  });
  if (error) throw new Error((await motivoDeLaFuncion(error)) ?? tx("No se pudo preparar el pase"));
  const url = (data as { url?: unknown } | null)?.url;
  if (typeof url !== "string" || !url.startsWith("https://")) throw new Error(tx("No se pudo preparar el pase"));
  return url;
}
