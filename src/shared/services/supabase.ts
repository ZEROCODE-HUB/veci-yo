import { tx } from "@/shared/idioma";
import "react-native-url-polyfill/auto";
import { AppState, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/shared/types/database.types";
import {
  fetchQueRenueva,
  marcarSalidaPorSesionMuerta,
  sesionMuerta,
  tomarMotivoDeSalida,
} from "./sesionViva";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    "Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_ANON_KEY. " +
      tx("Copiá .env.example a .env.local y completá los valores."),
  );
}

/**
 * Almacenamiento de sesión sobre SecureStore.
 *
 * La sesión de Supabase (access token + refresh token) supera con holgura el
 * límite de 2048 bytes por valor que impone SecureStore en Android, así que se
 * parte en fragmentos. La clave base guarda cuántos fragmentos hay; cada
 * fragmento vive en `<clave>.<n>`.
 *
 * No se usa AsyncStorage: el refresh token permite emitir sesiones nuevas, y
 * en AsyncStorage queda en texto plano (regla 8 de AGENTS.md).
 *
 * En web SecureStore no existe. La app de produccion es movil; web solo se usa
 * para desarrollo y para las demos que revisa el cliente, asi que ahi se cae a
 * localStorage. Sin esta rama, el login responde 200 pero la sesion nunca se
 * guarda y la app se queda en la pantalla de acceso.
 */
const TAMANO_FRAGMENTO = 1800;

const almacenamientoWeb = {
  async getItem(clave: string) {
    try {
      return globalThis.localStorage?.getItem(clave) ?? null;
    } catch {
      return null;
    }
  },
  async setItem(clave: string, valor: string) {
    try {
      globalThis.localStorage?.setItem(clave, valor);
    } catch {
      // modo privado o almacenamiento bloqueado
    }
  },
  async removeItem(clave: string) {
    try {
      globalThis.localStorage?.removeItem(clave);
    } catch {
      // nada que limpiar
    }
  },
};

const almacenamientoNativo = {
  async getItem(clave: string): Promise<string | null> {
    try {
      const cabecera = await SecureStore.getItemAsync(clave);
      if (cabecera === null) return null;

      const total = Number(cabecera);
      if (!Number.isInteger(total) || total < 1) return null;

      const fragmentos: string[] = [];
      for (let i = 0; i < total; i += 1) {
        const parte = await SecureStore.getItemAsync(`${clave}.${i}`);
        if (parte === null) return null; // fragmento perdido: la sesión no sirve
        fragmentos.push(parte);
      }
      return fragmentos.join("");
    } catch {
      return null;
    }
  },

  async setItem(clave: string, valor: string): Promise<void> {
    try {
      await this.removeItem(clave);

      const fragmentos: string[] = [];
      for (let i = 0; i < valor.length; i += TAMANO_FRAGMENTO) {
        fragmentos.push(valor.slice(i, i + TAMANO_FRAGMENTO));
      }

      for (let i = 0; i < fragmentos.length; i += 1) {
        await SecureStore.setItemAsync(`${clave}.${i}`, fragmentos[i]);
      }
      await SecureStore.setItemAsync(clave, String(fragmentos.length));
    } catch {
      // Si no se pudo persistir, la sesión vive solo en memoria.
    }
  },

  async removeItem(clave: string): Promise<void> {
    try {
      const cabecera = await SecureStore.getItemAsync(clave);
      if (cabecera !== null) {
        const total = Number(cabecera);
        if (Number.isInteger(total)) {
          for (let i = 0; i < total; i += 1) {
            await SecureStore.deleteItemAsync(`${clave}.${i}`);
          }
        }
      }
      await SecureStore.deleteItemAsync(clave);
    } catch {
      // nada que limpiar
    }
  },
};

const almacenamientoSesion =
  Platform.OS === "web" ? almacenamientoWeb : almacenamientoNativo;

/** El mismo almacén, para lo poco más que la app recuerda en el dispositivo. */
export const almacenamientoLocal = almacenamientoSesion;

// Una función que responde 401 se reintenta con la sesión renovada; si no se
// puede renovar, la sesión está muerta y se cierra aquí (ver `sesionViva`).
const cerrarSesionMuerta = async () => {
  marcarSalidaPorSesionMuerta();
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
};

// El tipo va escrito: el cliente se nombra a sí mismo dentro de su `fetch`.
export const supabase: SupabaseClient<Database> = createClient<Database>(url, anonKey, {
  global: {
    fetch: fetchQueRenueva(
      (...args) => fetch(...args),
      async () => {
        /*
          El aviso se deja puesto **antes**: si la sesión está muerta, la
          librería la cierra dentro de `refreshSession` y el aviso de salida se
          lee en ese mismo momento. Si renueva bien, se retira.
        */
        marcarSalidaPorSesionMuerta();
        const { data, error } = await supabase.auth.refreshSession();
        const permiso = error ? null : (data.session?.access_token ?? null);
        if (permiso) tomarMotivoDeSalida();
        return permiso;
      },
      cerrarSesionMuerta,
    ),
  },
  auth: {
    storage: almacenamientoSesion,
    autoRefreshToken: true,
    persistSession: true,
    // En React Native no hay URL de la que leer el token del magic link.
    detectSessionInUrl: false,
  },
});

export type { Database };

/**
 * El refresco automático solo debe correr con la app en primer plano: en
 * segundo plano el temporizador no es fiable y genera reintentos fallidos.
 */
AppState.addEventListener("change", (estado) => {
  if (estado === "active") {
    void supabase.auth.startAutoRefresh();
    void comprobarQueSigueViva();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});

/**
 * Al volver a la app se pregunta si la sesión sigue viva. Si la anularon en el
 * servidor --otra persona cerró esa cuenta en todos lados, se cambió la
 * contraseña, se dio de baja-- se cierra aquí y se avisa, en vez de dejar la
 * pantalla trabajando con una sesión que ya no sirve.
 */
async function comprobarQueSigueViva() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  // El aviso va antes, por lo mismo que al renovar: si está muerta, la
  // librería cierra la sesión dentro de `getUser`.
  marcarSalidaPorSesionMuerta();
  const { error } = await supabase.auth.getUser();
  if (sesionMuerta(error)) await cerrarSesionMuerta();
  else tomarMotivoDeSalida();
}
