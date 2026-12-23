import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import { theme } from "@/config";
import { View, Text, ScrollView } from "react-native";
import { InsigniaRow } from "../components/reputacion";
import { useReputacion } from "../hooks/useReputacion";
import { SegunLaCarga } from "@/shared/components";

export function ReputacionScreen() {
  const relleno = useRellenoParaElFlotante();
  const { insignias, carga } = useReputacion();

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView contentContainerStyle={{ paddingBottom: relleno }} className="flex-1" contentContainerClassName="p-4 gap-3.5">
        <Text
          className="text-base font-semibold text-gray-900"
          style={{ lineHeight: 22 }}
        >
          {tx("Tus Insignias de vecino reconocen tu participación y buenas acciones en la comunidad.")}
        </Text>

        <View
          className="bg-white rounded-xl p-4"
          style={{
            shadowColor: theme.colors.shadow,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.08,
            shadowRadius: 8,
            elevation: 3,
          }}
        >
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-lg font-bold text-gray-900">
              {tx("Insignias de vecino")}
            </Text>
          </View>
          <SegunLaCarga estado={carga} texto={tx("tus insignias")} forma="lineas" cuantos={4} enLinea>
            {insignias.map((insignia, index) => (
              <InsigniaRow
                key={insignia.key}
                insignia={insignia}
                isLast={index === insignias.length - 1}
              />
            ))}
          </SegunLaCarga>
        </View>

        <View className="h-6" />
      </ScrollView>
    </View>
  );
}
