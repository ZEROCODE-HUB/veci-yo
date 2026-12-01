import { useState } from "react";
import { guardarIdioma, reiniciarLaApp } from "@/shared/idioma/guardado";
import { guardarMiIdioma } from "@/shared/services/miIdioma";
import { useAuthStore } from "@/stores";

/** Cambia el idioma en este dispositivo y, con sesión, el de los avisos y correos. */
export function useCambiarIdioma() {
  const usuarioId = useAuthStore((s) => s.usuarioId);
  const [cambiando, setCambiando] = useState(false);
  return {
    cambiando,
    cambiar: async (codigo: string) => {
      setCambiando(true);
      guardarIdioma(codigo);
      // Si no se pudo guardar en la cuenta, se vuelve a intentar al abrir la app.
      if (usuarioId) await guardarMiIdioma(usuarioId, codigo).catch(() => {});
      await reiniciarLaApp();
    },
  };
}
