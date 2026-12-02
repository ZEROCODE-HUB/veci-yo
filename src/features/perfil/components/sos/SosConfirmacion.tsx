import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { View, Text } from "react-native";
import { Button } from "@/shared/components";
import { IlustracionSos } from "./IlustracionSos";

/**
 * El paso que falta antes de que suene.
 *
 * La alarma se disparaba al entrar en la pantalla, y se entra desde un renglón
 * de «Perfil» que está justo encima de «Configuración»: un toque de más y ya
 * sonaba en el teléfono de todos los guardias de turno, con el nombre y el
 * departamento de quien lo pulsó. Decidido con el cliente el 29/09/2026
 * (punto 69 de `REVISAR-A-OJO.md`).
 *
 * La confirmación vive **aquí** y no en el botón de «Perfil» porque así vale
 * para cualquier camino que lleve a esta pantalla, hoy y mañana. Y es un solo
 * toque más, grande y sin texto que leer: en una emergencia real no se lee, se
 * pulsa lo rojo.
 */
interface Props {
  onConfirmar: () => void;
  onCancelar: () => void;
}

export function SosConfirmacion({ onConfirmar, onCancelar }: Props) {
  return (
    <View className="flex-1 p-4 gap-5">
      <View
        className="bg-white rounded-xl p-5 gap-2"
        style={{
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
          elevation: 3,
        }}
      >
        <Text
          className="text-lg font-extrabold text-center text-gray-900"
          style={{ lineHeight: 24 }}
        >
          {tx("¿Activar la alarma de emergencia?")}
        </Text>
        <Text className="text-base text-center text-gray-600">
          {tx("Sonará en el teléfono de todos los guardias de turno con tu nombre y tu departamento.")}
        </Text>
      </View>

      <IlustracionSos />

      <Button variant="danger" onPress={onConfirmar}>
        {tx("🚨 Sí, pedir auxilio ahora")}
      </Button>
      <Button variant="secondary" onPress={onCancelar}>
        {tx("Volver sin avisar")}
      </Button>
    </View>
  );
}
