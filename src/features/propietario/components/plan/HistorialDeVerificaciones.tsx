import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { desdeLaBase, formatDateTime } from "@/shared/utils";
import type { VerificacionHecha } from "../../services/historialDeVerificaciones.repo";
import { deDondeSeDesconto } from "../../services/historialDelPlan";

/**
 * El historial completo de verificaciones de antecedentes de la vivienda, con
 * de dónde se descontó cada una (04/12/2026, el cliente). TRA y SIRE no salen:
 * no se descuentan de nada.
 */
export function HistorialDeVerificaciones({ historial }: { historial: VerificacionHecha[] }) {
  if (historial.length === 0) {
    return (
      <Text className="text-sm text-gray-500">{tx("Todavía no hiciste ninguna verificación.")}</Text>
    );
  }
  return (
    <View className="gap-2">
      {historial.map((v) => (
        <View key={v.id} className="flex-row items-center justify-between gap-3 rounded-xl bg-gray-50 px-3 py-2.5">
          <View className="shrink">
            <Text className="text-sm font-semibold text-gray-900" numberOfLines={1}>
              {v.huesped || tx("Huésped")}
            </Text>
            <Text className="text-xs text-gray-500">{formatDateTime(desdeLaBase(v.ejecutadaEn))}</Text>
          </View>
          <Text className="shrink text-right text-xs font-semibold text-gray-700">
            {deDondeSeDesconto(v)}
          </Text>
        </View>
      ))}
    </View>
  );
}
