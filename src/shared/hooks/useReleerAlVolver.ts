import { useCallback, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";

/**
 * Vuelve a pedir unas consultas cada vez que la pantalla recupera el foco,
 * salvo la primera, que ya las pide al montarse (14/12/2026).
 *
 * El Inicio se queda montado debajo de las pantallas a las que se va desde
 * él, así que al volver no pedía nada: «Tu edificio, paso a paso» seguía
 * enseñando un paso pendiente que el administrador acababa de completar.
 */
export function useReleerAlVolver(releer: () => void): void {
  const primera = useRef(true);
  const ultima = useRef(releer);
  ultima.current = releer;
  useFocusEffect(
    useCallback(() => {
      if (primera.current) {
        primera.current = false;
        return;
      }
      ultima.current();
    }, []),
  );
}
