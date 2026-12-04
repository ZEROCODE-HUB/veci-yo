import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { useClaveDeMiPuerta } from "../../hooks/useClaveDeMiPuerta";

/**
 * La clave de la puerta, grande y arriba del todo en la pantalla de inicio del
 * huésped (04/12/2026, el cliente): es lo primero que busca al llegar. Solo
 * aparece con la estancia en curso, porque la base no la entrega de otro modo.
 */
export function ClaveDeLaPuertaGrande({ unidadId }: { unidadId: string | undefined }) {
  const clave = useClaveDeMiPuerta(unidadId);
  if (!clave) return null;
  return (
    <View
      className="items-center gap-1 rounded-2xl px-5 py-4"
      style={{ backgroundColor: theme.colors.primaryLight, boxShadow: theme.shadows.card }}
      accessibilityLabel={tx`Clave de la puerta: ${clave}`}
    >
      <Text className="text-sm font-semibold text-gray-700">{tx("🔑 Clave de la puerta")}</Text>
      <Text className="text-4xl font-bold tracking-widest text-gray-900" selectable>
        {clave}
      </Text>
    </View>
  );
}
