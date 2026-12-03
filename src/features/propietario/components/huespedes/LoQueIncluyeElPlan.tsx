import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { SegunLaCarga, type EstadoDeLaCarga } from "@/shared/components";
import type { LoQueTraeElPlan } from "../../services/suscripcion.repo";

/**
 * Lo que trae la suscripción cada mes, en el modal de pago (03/12/2026):
 * verificaciones de antecedentes y, en Colombia, TRA y SIRE. Antes se pagaba
 * sin saberlo.
 */
export function LoQueIncluyeElPlan({
  plan,
  estado,
}: {
  plan: LoQueTraeElPlan | null;
  estado: EstadoDeLaCarga;
}) {
  const filas = plan
    ? [
        { clave: "antecedentes", nombre: tx("Verificación de antecedentes"), cupo: plan.antecedentes },
        ...(plan.tra ? [{ clave: "tra", nombre: tx("Reportes a la TRA"), cupo: plan.tra }] : []),
        ...(plan.sire ? [{ clave: "sire", nombre: tx("Reportes al SIRE"), cupo: plan.sire }] : []),
      ]
    : [];

  return (
    <SegunLaCarga estado={estado} texto={tx("lo que incluye el plan")} forma="lineas" cuantos={3} enLinea>
      {plan ? (
        <View className="rounded-xl p-3 gap-2" style={{ backgroundColor: theme.colors.primaryLight }}>
          <Text className="text-sm font-bold text-gray-900">{tx("Tu plan incluye cada mes")}</Text>
          {filas.map((f) => (
            <View key={f.clave} className="flex-row items-center justify-between gap-2">
              <Text className="text-sm text-gray-900 flex-1">{f.nombre}</Text>
              <Text className="text-sm font-bold text-gray-900">
                {tx`${f.cupo.alMes} al mes`}
              </Text>
            </View>
          ))}
          <Text className="text-xs text-gray-500" style={{ lineHeight: 18 }}>
            {tx("Se renuevan el día 1. Si se te acaban, compras más cuando quieras: los extra no vencen.")}
          </Text>
        </View>
      ) : null}
    </SegunLaCarga>
  );
}
