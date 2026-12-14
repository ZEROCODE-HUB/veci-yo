import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/config";
import { useConsumoVerificaciones } from "../hooks/useConsumoVerificaciones";
import { avisoDeVerificaciones } from "../helpers/verificacionesQueQuedan";

/**
 * «Te quedan X verificaciones de tu paquete mensual», al terminar de registrar
 * un huésped (14/12/2026, Mijael). Solo lo ve quien responde por la vivienda.
 */
export function VerificacionesDeLaReserva({ unidadId }: { unidadId: string }) {
  const { datos } = useConsumoVerificaciones(unidadId);
  const texto = avisoDeVerificaciones(datos);
  if (!texto) return null;
  return (
    <View className="w-full flex-row items-start gap-2 rounded-xl p-3" style={{ backgroundColor: theme.colors.primaryLight }}>
      <Ionicons name="shield-checkmark-outline" size={18} color={theme.colors.primaryDark} />
      <Text className="flex-1 text-sm text-gray-900" style={{ lineHeight: 20 }}>
        {texto}
      </Text>
    </View>
  );
}
