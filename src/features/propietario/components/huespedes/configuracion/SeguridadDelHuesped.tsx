import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { Toggle } from "@/shared/components";
import { useEquipamientoObligatorio } from "@/shared/hooks/useEquipamientoObligatorio";
import { SeccionDeConfiguracion } from "./SeccionDeConfiguracion";
import type { RentaCorta } from "./tipos";

/**
 * «Seguridad del huésped»: los equipos que el anfitrión declara que tiene el
 * departamento. Hasta el 14/12/2026 se llamaba «Confianza del departamento»
 * y tenía tres casillas; ahora siete.
 *
 * Aquí estaban «Ocultar número de departamento en la lista pública» y «Ocultar
 * mi teléfono». Se quitaron el 16/10/2026: la lista de renta corta pasó a ser
 * solo de la portería y la administración, que ven siempre el número y el
 * teléfono, así que las dos casillas ya no cambiaban nada. Las columnas se
 * quedan.
 */
export function SeguridadDelHuesped({ renta: r }: { renta: RentaCorta }) {
  // Nombre, orden y si se muestra: la lista `equipamiento_obligatorio`. Una
  // casilla oculta conserva lo que tenía guardado.
  const equipamiento = useEquipamientoObligatorio();
  return (
    <SeccionDeConfiguracion titulo={tx("Seguridad del huésped")}>
      {/*
        Dice qué significa marcarlas, porque hasta hoy no lo decía y lo que
        salía al otro lado era un icono verde indistinguible de una
        comprobación del edificio (REVISAR-A-OJO 174).
      */}
      <Text className="text-xs text-center mb-3" style={{ color: theme.colors.textSecondary }}>
        {tx("Marca los equipos que tiene tu departamento. La administración puede subir a comprobarlos. Si cambias alguno después, hay que comprobarlo de nuevo.")}
      </Text>
      {equipamiento.map((op) => (
        <View
          key={op.clave}
          className="flex-row items-center justify-between py-2.5"
          style={{ borderBottomWidth: 1, borderBottomColor: theme.colors.borderLight }}
        >
          <Text className="shrink text-sm text-gray-900">{op.etiqueta}</Text>
          <Toggle
            value={!!r.cumplimiento[op.clave]}
            onChange={(v) => r.setCumplimiento((c) => ({ ...c, [op.clave]: v }))}
          />
        </View>
      ))}
    </SeccionDeConfiguracion>
  );
}
