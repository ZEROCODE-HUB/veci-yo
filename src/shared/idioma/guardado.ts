/**
 * Dónde se recuerda el idioma elegido en este dispositivo. Versión de la web y
 * de las pruebas; en el celular Metro toma `guardado.native.ts`.
 *
 * Se lee **sin esperar**: el idioma tiene que estar puesto antes de que se
 * cargue la primera pantalla.
 */
const CLAVE = "veciyo.idioma";

export function idiomaGuardado(): string | null {
  try {
    return globalThis.localStorage?.getItem(CLAVE) ?? null;
  } catch {
    return null;
  }
}

export function guardarIdioma(codigo: string): void {
  try {
    globalThis.localStorage?.setItem(CLAVE, codigo);
  } catch {
    // Sin almacenamiento, la próxima vez sale el del dispositivo.
  }
}

export async function reiniciarLaApp(): Promise<void> {
  globalThis.location?.reload();
}
