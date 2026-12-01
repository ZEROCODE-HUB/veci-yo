import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { View, Text } from "react-native";
import { Button, Modal, Toggle } from "@/shared/components";

export function PropietarioServiciosModal({
  visible,
  servicios,
  onToggle,
  onClose,
}: {
  visible: boolean;
  servicios: Record<string, boolean>;
  onToggle: (key: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={tx("Configurar servicios del inquilino")}
    >
      <View className="flex-col gap-4">
        <Text className="text-sm text-gray-900" style={{ lineHeight: 22 }}>
          {tx("Elige qué paga el inquilino del departamento")}
        </Text>
        <View
          className="rounded-xl overflow-hidden"
          style={{ borderWidth: 1, borderColor: theme.colors.border }}
        >
          <View
            className="flex-row justify-between px-4 py-2.5"
            style={{
              backgroundColor: theme.colors.bgMuted,
              borderBottomWidth: 1,
              borderBottomColor: theme.colors.border,
            }}
          >
            <Text className="text-sm font-semibold text-gray-900">
              {tx("Servicios")}
            </Text>
            <Text className="text-sm font-semibold text-gray-900">{tx("Estado")}</Text>
          </View>
          {Object.entries(servicios).map(([key, value], index, array) => (
            <View
              key={key}
              className="flex-row items-center justify-between px-4 py-3"
              style={{
                borderBottomWidth: index < array.length - 1 ? 1 : 0,
                borderBottomColor: theme.colors.borderLight,
              }}
            >
              <Text className="shrink text-base text-gray-900 capitalize">{key}</Text>
              <Toggle value={value} onChange={() => onToggle(key)} />
            </View>
          ))}
        </View>
        <Button variant="primary" onPress={onClose}>
          {tx("Aceptar")}
        </Button>
      </View>
    </Modal>
  );
}
