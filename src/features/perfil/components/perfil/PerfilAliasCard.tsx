import { tx } from "@/shared/idioma";
import { View, Text } from "react-native";
import { theme } from "@/config";
import { Button, Input, Toggle } from "@/shared/components";

interface Props {
  alias: string;
  /**
   * El huesped temporal no entra al cuadro de honor, asi que ofrecerle
   * esconder su nombre ahi es ofrecerle algo que no existe.
   */
  ocultarCuadroHonor?: boolean;
  usaCuadroHonor: boolean;
  guardando: boolean;
  onAliasChange: (value: string) => void;
  onCuadroHonorChange: (value: boolean) => void;
  onGuardar: () => void;
}

export function PerfilAliasCard(props: Props) {
  return (
    <View
      className="bg-white rounded-xl p-4 gap-3"
      style={{
        shadowColor: theme.colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <View>
        <Text className="text-base font-bold text-gray-900">
          {tx("Alias / Anonimato")}
        </Text>
        {/*
          Hueco 21 (21/10/2026): el alias se usa siempre que exista, con el
          depto al lado, en el chat y en las reservas de zonas; ya no hay
          casilla por sección.
        */}
        <Text className="text-xs text-gray-500 mt-1">
          {tx("Si pones un alias, es lo que ven los demás en el chat y en las reservas de zonas comunes, con el número de tu depto al lado.")}
        </Text>
      </View>

      {/* El marcador de posición decía "GuilleSv" a cualquiera que abriera la
          pantalla, y ese mismo valor se guardaba si se dejaba vacío. */}
      <Input
        label={tx("Alias (opcional)")}
        value={props.alias}
        onChangeText={props.onAliasChange}
        placeholder={tx("Ej. VecinoDel301")}
      />

      {!props.ocultarCuadroHonor && (
        <View className="flex-row justify-between items-center">
          <Text className="shrink text-sm text-gray-900">
            {tx("Usar alias en Cuadro de Honor")}
          </Text>
          <Toggle
            value={props.usaCuadroHonor}
            onChange={props.onCuadroHonorChange}
          />
        </View>
      )}


      <Text
        className="text-xs text-gray-400 p-2.5 rounded-xl"
        style={{ backgroundColor: theme.colors.bgMuted }}
      >
        {tx("En el directorio de propiedades, la administración y la portería ven tu nombre real.")}
      </Text>

      <Button
        variant="primary"
        onPress={props.onGuardar}
        disabled={props.guardando}
      >
        {props.guardando ? tx("Guardando...") : tx("Guardar alias")}
      </Button>
    </View>
  );
}
