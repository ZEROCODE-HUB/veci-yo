/**
 * Abre el enlace del pase de Wallet (30/12/2026). Depende de la plataforma y
 * por eso vive aparte de los servicios, igual que `compartirQr.ts`.
 *
 * En la web se navega en la misma pestaña: el enlace llega después de una
 * espera, y Safari bloquea una ventana nueva que no sale directo de un toque.
 * Es Safari quien reconoce el `.pkpass` y ofrece «Agregar».
 */
import { Linking, Platform } from "react-native";

export async function abrirPaseDeWallet(url: string): Promise<void> {
  if (Platform.OS === "web") {
    globalThis.location.assign(url);
    return;
  }
  await Linking.openURL(url);
}

export const navegadorDelDispositivo = () => globalThis.navigator?.userAgent ?? "";
