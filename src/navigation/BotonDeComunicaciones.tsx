import React from "react";
import { StyleSheet, View } from "react-native";
import { useNavigationState } from "@react-navigation/native";
import { CommsFab } from "@/features/home/components/CommsFab";
import { useAuthStore } from "@/stores/auth-store";
import { abrirEnLaPestanaActual } from "./navegacionGlobal";
import { pantallaMasAdentro } from "./helpers/pantallaMasAdentro";

/** Donde el botón no tiene sentido: ya son el chat o la llamada. */
const PANTALLAS_SIN_BOTON = new Set(["Chat", "ChatConversacion", "ChatNuevo", "Llamada"]);

/**
 * El botón de chat y llamadas en todas las pantallas de la app (pedido del
 * 11/12/2026). Antes solo estaba en Inicio y en Vivienda, montado por cada
 * pantalla; ahora va una sola vez encima de las pestañas.
 *
 * El profesional permanente no chatea, como antes (20/11/2026). La portería
 * lo tiene solo si el administrador se lo habilita: eso lo decide `CommsFab`.
 */
export function BotonDeComunicaciones({ alturaDeLaBarra }: { alturaDeLaBarra: number }) {
  const rolActivo = useAuthStore((s) => s.rolActivo);
  const pantalla = useNavigationState((estado) => pantallaMasAdentro(estado));
  if (rolActivo === "trabajador" || (pantalla && PANTALLAS_SIN_BOTON.has(pantalla))) return null;
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <CommsFab abajo={alturaDeLaBarra + 80} abrir={abrirEnLaPestanaActual} />
    </View>
  );
}
