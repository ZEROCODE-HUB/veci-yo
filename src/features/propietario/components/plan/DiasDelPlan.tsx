import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/config";
import { usePeriodoDelPlan } from "../../hooks/usePeriodoDelPlan";

/**
 * «Prueba gratis: te quedan N días» (14/12/2026), arriba del resumen de la
 * renta corta y en «Mi plan». La prueba es el periodo activado sin cobro;
 * pagado, dice cuántos días le quedan al plan.
 */
export function DiasDelPlan({ unidadId }: { unidadId: string | undefined }) {
  const periodo = usePeriodoDelPlan(unidadId);
  if (!periodo) return null;
  const { dias, sinCobro } = periodo;
  const texto = sinCobro
    ? dias === 0
      ? tx("Tu prueba gratis terminó")
      : dias === 1
        ? tx("Prueba gratis: te queda 1 día")
        : tx`Prueba gratis: te quedan ${dias} días`
    : dias === 1
      ? tx("Tu plan: te queda 1 día")
      : tx`Tu plan: te quedan ${dias} días`;

  return (
    <View
      className="flex-row items-center gap-2 self-start rounded-full bg-white px-3 py-1.5"
      accessibilityRole="text"
      accessibilityLabel={texto}
    >
      <Ionicons name={sinCobro ? "gift-outline" : "time-outline"} size={16} color={theme.colors.primaryDark} />
      <Text className="text-xs font-bold text-gray-900">{texto}</Text>
    </View>
  );
}
