import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import type { DirectorioEstacionamiento } from "../types/directorio";
export function DirectorioEstacionamientoCard({
  item,
  onPress,
}: {
  item: DirectorioEstacionamiento;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="active:opacity-80"
      style={{
        backgroundColor: theme.colors.bgCard,
        borderRadius: 20,
        paddingVertical: 14,
        paddingHorizontal: 16,
        boxShadow: theme.shadows.card,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <View style={{ flex: 1 }}>
          <Text className="text-sm font-bold text-gray-900">
            {/* El nivel junto al código (16/11/2026): «S1-03 · Sótano 1». */}
            {tx`Estacionamiento ${item.nivel ? `${item.codigo} · ${item.nivel}` : item.codigo} — Torre ${item.torreNumero}`}
          </Text>
          <Text className="text-xs text-gray-500">
            {tx`Ubicación: ${item.ubicacion} → Depto ${item.unidad.codigo}`}
          </Text>
          <Text className="text-xs text-gray-500">
            {tx`Propietario: ${item.contactos.propietario.nombre}`}
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={theme.colors.textMuted}
        />
      </View>
      <Text className="text-xs text-gray-500" style={{ marginTop: 8 }}>
        {tx`Propietario: ${item.contactos.propietario.nombre} · Anfitrión primario: ${item.contactos.anfitrion.nombre} · Admin: ${item.contactos.administrador.nombre}`}
      </Text>
    </Pressable>
  );
}
