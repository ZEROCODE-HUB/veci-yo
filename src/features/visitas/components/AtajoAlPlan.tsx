import { tx } from "@/shared/idioma";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/config";
import { useConsumoVerificaciones } from "../hooks/useConsumoVerificaciones";
import { verificacionesQueQuedan } from "../helpers/verificacionesQueQuedan";

/**
 * Atajo a «Mi plan de renta corta» con las verificaciones de antecedentes que
 * le quedan a la vivienda, contando las extra. Sale en Visitas › Huéspedes y
 * al crear un huésped temporal. TRA y SIRE no tienen límite desde el
 * 03/12/2026, así que no se cuentan.
 */
export function AtajoAlPlan({ unidadId, onPress }: { unidadId: string; onPress: () => void }) {
  const consumo = useConsumoVerificaciones(unidadId);
  const quedan = verificacionesQueQuedan(consumo.datos);

  const titulo = tx("Mi plan de renta corta");
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      className="flex-row items-center gap-3 rounded-2xl px-4 py-3.5 active:opacity-70"
      style={{ backgroundColor: theme.colors.primaryLight }}
    >
      <Ionicons name="stats-chart-outline" size={22} color={theme.colors.primaryDark} />
      <View className="flex-1">
        <Text className="text-sm font-semibold text-gray-900">{titulo}</Text>
        <Text className="text-xs text-gray-700">
          {quedan === null
            ? tx("Lo que te queda, lo usado y comprar extras")
            : tx`Este mes te quedan ${quedan} verificaciones de antecedentes`}
        </Text>
        <Text className="text-xs font-semibold" style={{ color: theme.colors.secondary }}>
          {tx("Ver lo usado y comprar extras")}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
    </Pressable>
  );
}
