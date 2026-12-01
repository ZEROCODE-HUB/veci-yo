/** Lo mismo que `guardado.ts`, en el celular. */
import * as SecureStore from "expo-secure-store";
import * as Updates from "expo-updates";
import { DevSettings } from "react-native";

const CLAVE = "veciyo.idioma";

export function idiomaGuardado(): string | null {
  try {
    return SecureStore.getItem(CLAVE);
  } catch {
    return null;
  }
}

export function guardarIdioma(codigo: string): void {
  try {
    SecureStore.setItem(CLAVE, codigo);
  } catch {
    // Sin almacenamiento, la próxima vez sale el del teléfono.
  }
}

export async function reiniciarLaApp(): Promise<void> {
  // En desarrollo `expo-updates` está apagado.
  if (Updates.isEnabled) await Updates.reloadAsync();
  else DevSettings.reload();
}
