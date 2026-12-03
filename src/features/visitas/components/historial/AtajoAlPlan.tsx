import { tx } from "@/shared/idioma";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/config";

/**
 * Atajo de Visitas › Huéspedes a «Tu plan este mes» en la configuración de
 * renta corta (03/12/2026, Mijael): lo que queda, lo usado y la compra de
 * extras, a un toque.
 */
export function AtajoAlPlan({ onPress }: { onPress: () => void }) {
  const titulo = tx("Tu plan este mes");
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
        <Text className="text-xs text-gray-500">{tx("Lo que te queda, lo usado y comprar extras")}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
    </Pressable>
  );
}
