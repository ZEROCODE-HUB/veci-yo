import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";

/**
 * Un paso de «Configurar la renta corta» (14/12/2026, Mijael: más intuitivo):
 * el número, un título corto y una frase de qué se decide aquí. Debajo van
 * sus tarjetas. Once tarjetas sueltas una debajo de otra no decían por dónde
 * empezar.
 */
export function PasoDeConfiguracion({
  numero,
  titulo,
  explicacion,
  children,
}: {
  numero: number;
  titulo: string;
  explicacion: string;
  children: React.ReactNode;
}) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3 px-1 pt-2" accessibilityRole="header">
        <View
          className="h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.colors.primary }}
        >
          <Text className="text-base font-bold text-gray-900">{numero}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-lg font-bold text-gray-900">{titulo}</Text>
          <Text className="text-sm text-gray-500">{explicacion}</Text>
        </View>
      </View>
      {children}
    </View>
  );
}
