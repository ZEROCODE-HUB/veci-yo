import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { BotonDelOjo } from "@/shared/components";
import { useClaveDeMiPuerta } from "../../hooks/useClaveDeMiPuerta";

/**
 * La clave de la puerta, grande y arriba del todo en la pantalla de inicio del
 * huésped (04/12/2026, el cliente): es lo primero que busca al llegar. Solo
 * aparece con la estancia en curso, porque la base no la entrega de otro modo.
 *
 * Sale oculta y se ve con el ojo (14/12/2026, Mijael): el celular se enseña,
 * se deja en la mesa. Oculta, ni el lector de pantalla la dice.
 */
export function ClaveDeLaPuertaGrande({ unidadId }: { unidadId: string | undefined }) {
  const clave = useClaveDeMiPuerta(unidadId);
  const [visible, setVisible] = useState(false);
  if (!clave) return null;
  return (
    <View
      className="items-center gap-1 rounded-2xl px-5 py-4"
      style={{ backgroundColor: theme.colors.primaryLight, boxShadow: theme.shadows.card }}
    >
      <Text className="text-sm font-semibold text-gray-700">{tx("🔑 Clave de la puerta")}</Text>
      <View className="flex-row items-center gap-2">
        <Text
          className="text-4xl font-bold tracking-widest text-gray-900"
          selectable={visible}
          accessibilityLabel={visible ? tx`Clave de la puerta: ${clave}` : tx("Clave de la puerta oculta")}
        >
          {visible ? clave : "••••"}
        </Text>
        <BotonDelOjo visible={visible} onCambiar={() => setVisible((v) => !v)} que={tx("la clave de la puerta")} />
      </View>
    </View>
  );
}
