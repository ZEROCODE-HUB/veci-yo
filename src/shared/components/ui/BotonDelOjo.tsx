import { tx } from "@/shared/idioma";
import React from "react";
import { Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/config";

/**
 * El ojo para ver u ocultar una clave (14/12/2026): la de la puerta del
 * huésped sale oculta y se enseña al pulsarlo. Dice en voz alta qué hace y en
 * qué estado está, también en web (`aria-pressed`).
 */
export function BotonDelOjo({
  visible,
  onCambiar,
  que,
  tamano = 22,
}: {
  visible: boolean;
  onCambiar: () => void;
  /** Lo que se enseña, para el nombre del botón: «la clave de la puerta». */
  que: string;
  tamano?: number;
}) {
  const nombre = visible ? tx`Ocultar ${que}` : tx`Mostrar ${que}`;
  return (
    <Pressable
      onPress={onCambiar}
      accessibilityRole="button"
      accessibilityLabel={nombre}
      accessibilityState={{ selected: visible }}
      aria-pressed={visible}
      hitSlop={10}
      className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
    >
      <Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={tamano} color={theme.colors.textSecondary} />
    </Pressable>
  );
}
