import { useContext } from "react";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";

/**
 * Lo que ocupa el botón flotante de chat y llamadas desde abajo: `CommsFab`
 * está a 80 y mide 56, más un margen. Sin este espacio al final del scroll,
 * el botón tapaba lo último de la lista --«Ver», el texto de Gratitud-- y no
 * había forma de subirlo (auditoría de responsividad, 25/10/2026).
 */
export const ESPACIO_PARA_EL_FLOTANTE = 80 + 56 + 16;

/** El espacio del botón si la pantalla está dentro de las pestañas, donde siempre está; si no, nada. */
export function useEspacioDelFlotante(): number | undefined {
  return useContext(BottomTabBarHeightContext) !== undefined ? ESPACIO_PARA_EL_FLOTANTE : undefined;
}

/**
 * Para las pantallas que llevan su propio `ScrollView` en vez de
 * `ScreenLayout`: dentro de las pestañas siempre está el botón
 * (`BotonDeComunicaciones`), y tapaba los ⋮ de la última torre y del último
 * departamento sin poder subirlos (23/12/2026, hoja de Aidee).
 */
export function useRellenoParaElFlotante(base = 16): number {
  return useEspacioDelFlotante() ?? base;
}
