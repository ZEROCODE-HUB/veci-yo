import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React, { useState } from "react";
import { View, TextInput, Text, Pressable, type ReturnKeyTypeOptions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { EtiquetaDelCampo } from "./EtiquetaDelCampo";

interface InputProps {
  label?: string;
  /** Una «i» junto a la etiqueta con lo que significa el campo (23/11/2026). */
  explicacion?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
  type?: "text" | "password" | "email" | "numeric";
  rows?: number;
  error?: string;
  showEditIcon?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  style?: object;
  editable?: boolean;
  /**
   * Solo deja cifras: lo demás se quita al escribir o pegar, y abre el
   * teclado numérico. Para pisos, cantidades, días o teléfonos; no para
   * montos (llevan separadores) ni documentos (pueden llevar letras).
   */
  soloCifras?: boolean;
  /**
   * Para nombres y apellidos: solo letras (con tildes y ñ), espacios,
   * apóstrofos, guiones y puntos. Se podían poner números (QA 23/10/2026).
   */
  soloLetras?: boolean;
  /**
   * Para pasar de un campo al siguiente con el teclado (13/11/2026, cliente:
   * «en Crear Cuenta el teclado tiene el botón Next para enviarte al
   * siguiente campo»). Quien monta el formulario le da al campo su `ref`,
   * pone `returnKeyType="next"` y en `onSubmitEditing` enfoca el siguiente;
   * el último lleva `"done"` y envía.
   */
  ref?: React.Ref<TextInput>;
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
}

const filtrarCifras = (texto: string) => texto.replace(/[^0-9]/g, "");
const filtrarNombre = (texto: string) => texto.replace(/[^\p{L}\p{M}\s'’.\-]/gu, "");

export function Input({
  label,
  explicacion,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  type = "text",
  rows = 3,
  error = "",
  showEditIcon = true,
  onFocus,
  onBlur,
  style,
  editable = true,
  soloCifras = false,
  soloLetras = false,
  ref,
  returnKeyType,
  onSubmitEditing,
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === "password";
  const secureTextEntry = isPassword && !showPassword;

  const borderColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.primary
      : theme.colors.border;

  return (
    <View style={style}>
      {label ? <EtiquetaDelCampo label={label} explicacion={explicacion} /> : null}
      <View className="relative">
        <TextInput
          ref={ref}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing ? () => onSubmitEditing() : undefined}
          /*
            Con «siguiente», el teclado se queda abierto al saltar de campo; si
            no, se cierra y se vuelve a abrir en cada salto.
          */
          submitBehavior={returnKeyType === "next" ? "submit" : undefined}
          value={value}
          onChangeText={
            soloCifras
              ? (texto) => onChangeText(filtrarCifras(texto))
              : soloLetras
                ? (texto) => onChangeText(filtrarNombre(texto))
                : onChangeText
          }
          /*
            La etiqueta se pinta arriba como un `<Text>` suelto y en el DOM no
            queda unida al campo: sin esto, el arbol de accesibilidad da siete
            campos sin nombre en la pantalla de Arquitectura --comprobado en el
            navegador-- y un lector de pantalla lee "campo de texto" siete
            veces. `Input` lo usa media aplicacion, asi que es de una linea y
            vale para todas.
          */
          accessibilityLabel={label}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.textMuted}
          multiline={multiline}
          numberOfLines={multiline ? rows : 1}
          keyboardType={
            soloCifras || type === "numeric"
              ? "numeric"
              : type === "email"
                ? "email-address"
                : "default"
          }
          secureTextEntry={secureTextEntry}
          /*
            Nombres y apellidos con mayúscula al empezar cada palabra
            (09/11/2026, Correcciones fila 14); correo y contraseña, sin
            mayúsculas automáticas; lo demás, como una frase.
          */
          autoCapitalize={
            soloLetras ? "words" : type === "email" || isPassword ? "none" : "sentences"
          }
          editable={editable}
          className="w-full bg-white rounded-2xl px-4 py-3.5 text-base text-gray-900 border"
          style={{
            borderColor,
            textAlignVertical: multiline ? "top" : "center",
            // En iOS `numberOfLines` no da alto: sin esto, `rows` solo valía en
            // Android y en la web (Para Claude 201, 01/11/2026).
            ...(multiline ? { minHeight: rows * 22 + 28 } : null),
            // El lápiz o el ojo flotan encima del campo: sin este margen, el
            // texto pasaba por debajo («Sin máximo» en un celular de 320;
            // auditoría de responsividad, 25/10/2026).
            ...(isPassword || showEditIcon ? { paddingRight: 40 } : null),
          }}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setShowPassword(!showPassword)}
            accessibilityRole="button"
            accessibilityLabel={
              showPassword ? tx("Ocultar la contraseña") : tx("Mostrar la contraseña")
            }
            className="absolute right-3.5 top-1/2 -translate-y-1/2"
          >
            <Ionicons
              name={showPassword ? "eye-off" : "eye"}
              size={18}
              color={theme.colors.textMuted}
            />
          </Pressable>
        ) : showEditIcon ? (
          <View
            className="absolute right-3.5 pointer-events-none"
            style={{
              top: multiline ? 14 : "50%",
              transform: multiline ? undefined : [{ translateY: -8 }],
            }}
          >
            <Ionicons
              name="create-outline"
              size={16}
              color={theme.colors.textMuted}
            />
          </View>
        ) : null}
      </View>
      {error ? (
        <Text className="text-xs text-danger mt-1.5 font-medium">{error}</Text>
      ) : null}
    </View>
  );
}
