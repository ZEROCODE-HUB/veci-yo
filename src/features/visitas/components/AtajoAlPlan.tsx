import { tx } from "@/shared/idioma";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/config";
import { useConsumoVerificaciones } from "../hooks/useConsumoVerificaciones";
import { useCuposDeReporte } from "../hooks/useCuposDeReporte";

/**
 * Atajo a «Tu plan este mes» con lo que le queda a la vivienda (03/12/2026,
 * Mijael): antecedentes y, en Colombia, TRA y SIRE, contando los extra. Sale
 * en Visitas › Huéspedes y al crear un huésped temporal.
 */
export function AtajoAlPlan({ unidadId, onPress }: { unidadId: string; onPress: () => void }) {
  const consumo = useConsumoVerificaciones(unidadId);
  const { cupos } = useCuposDeReporte(unidadId);

  const partes: string[] = [];
  if (consumo.datos) {
    const delMes = Math.max(0, (consumo.datos.incluidas ?? 0) - (consumo.datos.suscritasUsadas ?? 0));
    partes.push(tx`${delMes + consumo.datos.suplementarias} antecedentes`);
  }
  for (const c of cupos) {
    partes.push(`${Math.max(0, c.incluidos - c.usados) + c.extras} ${c.tipo.toUpperCase()}`);
  }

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
        <Text className="text-xs text-gray-700">
          {partes.length > 0
            ? tx`Este mes te quedan: ${partes.join(" · ")}`
            : tx("Lo que te queda, lo usado y comprar extras")}
        </Text>
        <Text className="text-xs font-semibold" style={{ color: theme.colors.secondary }}>
          {tx("Ver lo usado y comprar extras")}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
    </Pressable>
  );
}
