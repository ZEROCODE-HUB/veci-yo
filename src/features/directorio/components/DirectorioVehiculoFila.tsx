import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import type { VehiculoEnElDirectorio } from "../helpers/filtrosDelDirectorio";

/**
 * Un vehículo en la pestaña «Vehículos» (22/12/2026, FigJam #12): la placa,
 * cómo es y a qué vivienda va. Si es de una visita que está dentro, lo dice.
 * Al tocarlo se abre el detalle de su vivienda. El tipo llega como código
 * («auto») y se pinta con la etiqueta de la lista de la base.
 */
export function DirectorioVehiculoFila({
  item,
  etiquetaDeTipo,
  onPress,
}: {
  item: VehiculoEnElDirectorio;
  etiquetaDeTipo: (codigo: string) => string;
  onPress: () => void;
}) {
  const descripcion = [item.tipo ? etiquetaDeTipo(item.tipo) : null, item.marca, item.color]
    .filter(Boolean)
    .join(" · ");
  const deQuien = item.de === "visita" ? tx("Visita dentro") : tx("Residente");
  return (
    <Pressable
      onPress={onPress}
      className="active:opacity-80"
      accessibilityRole="button"
      accessibilityLabel={tx`Placa ${item.placa}, ${deQuien}, Torre ${item.torreNumero} · Depto ${item.codigo}`}
      style={{
        backgroundColor: theme.colors.bgCard,
        borderRadius: 16,
        paddingVertical: 12,
        paddingHorizontal: 16,
        boxShadow: theme.shadows.card,
      }}
    >
      <View className="flex-row items-center" style={{ gap: 8 }}>
        <Ionicons name="car-outline" size={20} color={theme.colors.textMuted} />
        <View className="flex-1" style={{ gap: 2 }}>
          <Text className="text-sm font-bold text-gray-900">{item.placa}</Text>
          {descripcion ? <Text className="text-xs text-gray-500">{descripcion}</Text> : null}
          <Text className="text-xs text-gray-500">
            {tx`${deQuien} · Torre ${item.torreNumero} · Depto ${item.codigo}`}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
      </View>
    </Pressable>
  );
}
