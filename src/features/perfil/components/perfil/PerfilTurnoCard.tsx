import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { formatRangoHoras } from "@/shared/utils";
import type { Turno } from "@/shared/types";
import { View, Text } from "react-native";
import type { GuardiaPerfil } from "../../types/perfil";

/**
 * El turno del guardia. Los turnos configurados se ven siempre, también en
 * turno (16/10/2026, como en la maqueta): antes solo salían sin turno activo.
 */
export function PerfilTurnoCard({
  guardia,
  turno,
}: {
  guardia: GuardiaPerfil;
  turno: Turno | null;
}) {
  return (
    <View
      className="bg-white rounded-xl p-4 gap-2.5"
      style={{
        shadowColor: theme.colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <View className="flex-row items-center gap-2">
        <Text style={{ fontSize: 20 }}>🕐</Text>
        <Text className="text-base font-bold text-gray-900">{tx("Mi Turno")}</Text>
      </View>
      {turno ? (
        <View className="gap-1.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-gray-500">{tx("Estado:")}</Text>
            <Text className="text-sm font-semibold text-green-600">
              {tx("En turno activo")}
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-gray-500">{tx("Horario:")}</Text>
            <Text className="text-sm font-medium text-gray-900">
              {formatRangoHoras(turno.horaInicio, turno.horaFin)}
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-gray-500">{tx("Garita:")}</Text>
            <Text className="text-sm text-gray-900">{guardia.garita}</Text>
          </View>
        </View>
      ) : (
        <View className="gap-1.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-gray-500">{tx("Estado:")}</Text>
            <Text className="text-sm font-medium text-gray-400">
              {tx("Sin turno activo")}
            </Text>
          </View>
        </View>
      )}
      {guardia.turnos?.length ? (
        <Text className="text-xs text-gray-500">
          {tx`Tus turnos configurados: ${guardia.turnos
            .map(
              (item) =>
                `${item.dia} ${formatRangoHoras(item.horaInicio, item.horaFin)}`,
            )
            .join(" · ")}`}
        </Text>
      ) : null}
    </View>
  );
}
