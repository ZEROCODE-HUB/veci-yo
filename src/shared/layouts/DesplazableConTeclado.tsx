import React from "react";
import { ScrollView, type ScrollViewProps } from "react-native";
import { EvitarTeclado } from "./EvitarTeclado";
import { useEspacioDelFlotante } from "./espacioParaElFlotante";

/**
 * Un `ScrollView` que deja sitio al teclado. Para las pantallas que no usan
 * `ScreenLayout` --que ya lo hace-- y tienen campos de texto.
 *
 * La app se dibuja de borde a borde, así que Android ya no achica la ventana
 * al abrir el teclado: tapaba los campos de abajo y no se podía bajar hasta
 * ellos (auditoría de responsividad, 24/10/2026). Recibe lo mismo que un
 * `ScrollView`, clases incluidas.
 */
export function DesplazableConTeclado({ children, ...props }: ScrollViewProps & { className?: string; contentContainerClassName?: string }) {
  // Dentro de las pestañas, lo último sube por encima del botón de chat y llamadas.
  const espacio = useEspacioDelFlotante();
  return (
    <EvitarTeclado
      style={{ flex: 1 }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        {...props}
        contentContainerStyle={espacio ? [props.contentContainerStyle, { paddingBottom: espacio }] : props.contentContainerStyle}
      >
        {children}
      </ScrollView>
    </EvitarTeclado>
  );
}
