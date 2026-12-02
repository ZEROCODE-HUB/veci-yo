import { tr, tx } from "@/shared/idioma";
import { theme } from "@/config";
import { View, Text, Pressable } from "react-native";
import type { PreguntaFrecuente } from "../../services";

export function PreguntaFrecuenteItem({
  item,
  open,
  onPress,
  onEdit,
}: {
  item: PreguntaFrecuente;
  open: boolean;
  onPress: () => void;
  /** Solo para la administración: abre el formulario de esta pregunta. */
  onEdit?: () => void;
}) {
  return (
    <View
      className="overflow-hidden"
      style={{
        backgroundColor: theme.colors.bgCard,
        borderRadius: open ? 20 : 999,
        shadowColor: theme.colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <Pressable
        onPress={onPress}
        className="flex-row items-center justify-between gap-2.5 py-3.5 px-4"
      >
        <Text className="flex-1 text-base font-medium text-gray-900">
          · {tr(item.pregunta)}
        </Text>
        <Text
          style={{
            fontSize: 14,
            color: theme.colors.textSecondary,
            transform: [{ rotate: open ? "180deg" : "0deg" }],
          }}
        >
          ▾
        </Text>
      </Pressable>
      {open && (
        <View className="px-4 pb-4">
          <Text className="text-sm text-gray-500" style={{ lineHeight: 22 }}>
            {tr(item.respuesta)}
          </Text>
          {onEdit ? (
            <Pressable onPress={onEdit} accessibilityRole="button" className="mt-3">
              <Text className="text-sm font-semibold text-primary">{tx("Editar")}</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}
