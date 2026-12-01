import { tx } from "@/shared/idioma";
import { View, Text, Image } from "react-native";

const fondoOnboarding = require("@/assets/branding/fondo-onboarding-3.jpg");

export function RegistroHero() {
  return (
    <View className="bg-white rounded-xl overflow-hidden shadow-card">
      <Image
        source={fondoOnboarding}
        style={{ width: "100%", height: 215 }}
        resizeMode="cover"
      />
      <Text className="text-base font-semibold text-gray-900 text-center p-4">
        {tx("Escribe tus datos para crear tu cuenta")}
      </Text>
    </View>
  );
}
