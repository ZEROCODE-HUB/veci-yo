import type { NavigationState, PartialState } from "@react-navigation/native";

type Estado = NavigationState | PartialState<NavigationState>;

/** El nombre de la pantalla que se ve: la ruta activa más adentro del árbol. */
export function pantallaMasAdentro(estado: Estado | undefined): string | undefined {
  let actual = estado;
  let nombre: string | undefined;
  while (actual?.routes?.length) {
    const ruta = actual.routes[actual.index ?? actual.routes.length - 1];
    nombre = ruta?.name;
    actual = ruta?.state as Estado | undefined;
  }
  return nombre;
}
