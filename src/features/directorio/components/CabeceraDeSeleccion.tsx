import { tx } from "@/shared/idioma";
import { Text, View } from "react-native";
import { Button } from "@/shared/components";
import type { SeleccionDeViviendas } from "../hooks/useSeleccionDeViviendas";

/**
 * «Seleccionar», y mientras se selecciona «Seleccionar todos (N)» y
 * «Cancelar». La usan el Directorio (16/11/2026, para un mensaje) y la lista
 * de departamentos de una torre (22/12/2026, para eliminar varios).
 */
export function CabeceraDeSeleccion({
  seleccion,
  total,
}: {
  seleccion: SeleccionDeViviendas;
  /** Las que se ven ahora, que son las que marca «Seleccionar todos». */
  total: number;
}) {
  if (total === 0) return null;
  return (
    <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
      {seleccion.activa ? (
        <>
          <Button key={seleccion.todas ? "quitar" : "todos"} size="sm" variant="ghost" onPress={seleccion.alternarTodas}>
            <Text>{seleccion.todas ? tx("Quitar todos") : tx`Seleccionar todos (${total})`}</Text>
          </Button>
          <Button key="cancelar" size="sm" variant="ghost" onPress={seleccion.terminar}>
            <Text>{tx("Cancelar")}</Text>
          </Button>
        </>
      ) : (
        <Button key="seleccionar" size="sm" variant="ghost" onPress={seleccion.empezar}>
          <Text>{tx("Seleccionar")}</Text>
        </Button>
      )}
    </View>
  );
}
