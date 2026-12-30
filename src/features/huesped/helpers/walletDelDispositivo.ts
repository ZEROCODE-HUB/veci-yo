import type { TipoDeWallet, WalletsDisponibles } from "../services/paseWallet.repo";

/**
 * Qué botón de Wallet enseñar (30/12/2026): el del teléfono que se tiene en
 * la mano. En el iPhone, Apple; en Android, Google. En la web se mira el
 * navegador, y en una computadora --donde no se sabe qué teléfono tiene-- los
 * dos. Solo los que tienen sus credenciales puestas.
 */
export function walletsParaEsteDispositivo(
  sistema: string,
  navegador: string,
  disponibles: WalletsDisponibles,
): TipoDeWallet[] {
  const deApple = sistema === "ios" || /iPhone|iPad|iPod/i.test(navegador);
  const deAndroid = sistema === "android" || /Android/i.test(navegador);
  const candidatos: TipoDeWallet[] = deApple ? ["apple"] : deAndroid ? ["google"] : ["google", "apple"];
  return candidatos.filter((t) => disponibles[t]);
}
