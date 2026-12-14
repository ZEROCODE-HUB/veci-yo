import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { SegunLaCarga, type EstadoDeLaCarga } from "@/shared/components";
import type { LoQueTraeElPlan } from "../../services/suscripcion.repo";

/**
 * Lo que trae la suscripción cada mes, en el modal de pago y en «Mi plan de
 * renta corta» (03/12/2026): las verificaciones de antecedentes y, en
 * Colombia, los reportes a la TRA y al SIRE, que no tienen límite.
 */
export function LoQueIncluyeElPlan({
  plan,
  estado,
}: {
  plan: LoQueTraeElPlan | null;
  estado: EstadoDeLaCarga;
}) {
  return (
    <SegunLaCarga estado={estado} texto={tx("lo que incluye el plan")} forma="lineas" cuantos={2} enLinea>
      {plan ? (
        <View className="rounded-xl p-3 gap-2" style={{ backgroundColor: theme.colors.primaryLight }}>
          <Text className="text-sm font-bold text-gray-900">{tx("Tu plan incluye cada mes")}</Text>
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-sm text-gray-900 flex-1">{tx("Verificación de antecedentes")}</Text>
            <Text className="text-sm font-bold text-gray-900">
              {tx`${plan.antecedentes.alMes} al mes`}
            </Text>
          </View>
          {plan.traYSireIlimitados ? (
            <Text className="text-sm text-gray-900">{tx("Reportes TRA y SIRE ilimitados")}</Text>
          ) : null}
          <Text className="text-xs text-gray-500" style={{ lineHeight: 18 }}>
            {tx("Las verificaciones se renuevan el día 1. Si se te acaban, compras más cuando quieras: las extra duran 90 días.")}
          </Text>
        </View>
      ) : null}
    </SegunLaCarga>
  );
}
