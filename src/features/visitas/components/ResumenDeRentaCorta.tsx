import { tx } from "@/shared/idioma";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/config";
import { useConsumoVerificaciones } from "../hooks/useConsumoVerificaciones";
import { verificacionesQueQuedan } from "../helpers/verificacionesQueQuedan";
import { DiasDelPlan } from "@/features/propietario/components/plan/DiasDelPlan";

interface Props {
  unidadId: string;
  onVerPlan: () => void;
  onConfigurar: () => void;
}

function BotonDelResumen({
  texto,
  icono,
  onPress,
}: {
  texto: string;
  icono: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={texto}
      className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-white px-3 py-3 active:opacity-70"
    >
      <Ionicons name={icono} size={18} color={theme.colors.primaryDark} />
      <Text className="shrink text-sm font-semibold text-gray-900">{texto}</Text>
    </Pressable>
  );
}

/**
 * El resumen de la renta corta (Visitas › Huéspedes y al crear un huésped
 * temporal): las verificaciones de antecedentes que quedan, contando las
 * extra, y dos botones (04/12/2026, el cliente): «Tu plan» y «Configuración de
 * renta corta», con su tuerca. TRA y SIRE no tienen límite desde el
 * 03/12/2026, así que no se cuentan.
 *
 * Sin verificaciones, avisa antes de registrar: el huésped saldrá como «no
 * verificado» y habrá que aprobarlo a mano con una justificación.
 */
export function ResumenDeRentaCorta({ unidadId, onVerPlan, onConfigurar }: Props) {
  const consumo = useConsumoVerificaciones(unidadId);
  const quedan = verificacionesQueQuedan(consumo.datos);

  return (
    <View className="gap-3 rounded-2xl px-4 py-3.5" style={{ backgroundColor: theme.colors.primaryLight }}>
      <View>
        <Text className="text-sm font-semibold text-gray-900">{tx("Renta corta")}</Text>
        <Text className="text-xs text-gray-700">
          {quedan === null
            ? tx("Lo que te queda, lo usado y comprar extras")
            : tx`Este mes te quedan ${quedan} verificaciones de antecedentes`}
        </Text>
      </View>
      <DiasDelPlan unidadId={unidadId} />

      {quedan === 0 ? (
        <View className="gap-1 rounded-xl p-3" style={{ backgroundColor: theme.colors.warningSoft }}>
          <Text className="text-xs font-bold" style={{ color: theme.colors.badgeAmberText }}>
            {tx("Huésped no verificado")}
          </Text>
          <Text className="text-xs" style={{ color: theme.colors.badgeAmberText }}>
            {tx("No te quedan verificaciones de antecedentes. Los huéspedes que registres no se verificarán y tendrás que aprobarlos a mano, con una justificación. Puedes comprar extras en «Tu plan».")}
          </Text>
        </View>
      ) : null}

      <View className="flex-row gap-2">
        <BotonDelResumen texto={tx("Tu plan")} icono="stats-chart-outline" onPress={onVerPlan} />
        <BotonDelResumen
          texto={tx("Configuración de renta corta")}
          icono="settings-outline"
          onPress={onConfigurar}
        />
      </View>
    </View>
  );
}
