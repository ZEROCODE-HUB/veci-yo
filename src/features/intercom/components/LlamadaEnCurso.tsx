import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Cargando } from "@/shared/components";
import { QueLlamadaEs } from "./QueLlamadaEs";

interface Props {
  /** Con quién: «Portería» o «Vivienda 102». */
  etiqueta: string;
  /** «Llamando…», «Conectando…» o «En llamada». */
  situacion: string;
  /** El tiempo de la llamada ya contestada, o nada mientras suena. */
  tiempo?: string;
  silencio: boolean;
  /** Si devuelven una promesa, el botón espera y no se pulsa dos veces. */
  onSilenciar: () => Promise<unknown> | void;
  onColgar: () => Promise<unknown> | void;
  /** Si la voz sale por el altavoz (true) o por el auricular (false). */
  altavoz?: boolean;
  /** Cambia entre altavoz y auricular. Sin él, no hay botón. */
  onAltavoz?: () => Promise<unknown> | void;
}

/**
 * La llamada en curso del intercomunicador.
 *
 * Era una línea de texto y dos botones planos (Para Claude, 21/10/2026:
 * «mejorar la interfaz de la llamada en curso»). Ahora se ve con quién se
 * habla, si está sonando o ya contestaron, el tiempo en grande, y los dos
 * controles redondos de cualquier teléfono: silenciar y colgar.
 *
 * 17/11/2026, pedido del cliente: botón Altavoz, entre los dos.
 */
export function LlamadaEnCurso({
  etiqueta,
  situacion,
  tiempo,
  silencio,
  onSilenciar,
  onColgar,
  altavoz = false,
  onAltavoz,
}: Props) {
  /*
    Colgar y silenciar tardan lo que tarde la red, y no decían nada: se
    pulsaban otra vez (13/11/2026). Mientras, el botón gira y no se deja.
  */
  const [silenciando, setSilenciando] = useState(false);
  const [colgando, setColgando] = useState(false);
  const [cambiandoSalida, setCambiandoSalida] = useState(false);
  const esperar = async (
    accion: () => Promise<unknown> | void,
    marcar: (valor: boolean) => void,
  ) => {
    marcar(true);
    try {
      await accion();
    } catch {
      // El aviso del fallo, si lo hay, lo da quien llama.
    } finally {
      marcar(false);
    }
  };

  return (
    <View className="items-center gap-5 py-2">
      <View
        className="h-24 w-24 items-center justify-center rounded-full"
        style={{ backgroundColor: theme.colors.infoBg }}
      >
        <Ionicons
          name={
            // La etiqueta puede llevar el nombre delante: «Ana Ruiz · Portería».
            etiqueta.endsWith("Portería")
              ? "shield-checkmark"
              : etiqueta.endsWith("Administración")
                ? "business"
                : "home"
          }
          size={44}
          color={theme.colors.secondary}
        />
      </View>

      <View className="items-center gap-1">
        <Text className="text-xl font-bold text-gray-900">{etiqueta}</Text>
        <Text className="text-sm text-gray-500">{situacion}</Text>
        <QueLlamadaEs />
        {tiempo ? (
          <Text
            className="text-3xl font-bold text-gray-900 mt-1"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {tiempo}
          </Text>
        ) : null}
      </View>

      <View className="flex-row items-start justify-center gap-8 mt-1">
        <View className="items-center gap-1.5">
          <Pressable
            onPress={() => void esperar(onSilenciar, setSilenciando)}
            disabled={silenciando || colgando}
            accessibilityRole="button"
            accessibilityLabel={silencio ? tx("Activar micrófono") : tx("Silenciar")}
            aria-pressed={silencio}
            aria-busy={silenciando}
            accessibilityState={{ selected: silencio, busy: silenciando }}
            className="h-16 w-16 items-center justify-center rounded-full"
            /*
              Con los colores de `llamadaControl*` --pensados para fondo oscuro,
              blancos translúcidos-- el botón no se veía sobre la ventana blanca
              (Para Claude, 21/10/2026).
            */
            style={{
              backgroundColor: silencio ? theme.colors.text : theme.colors.bgMuted,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            {silenciando ? (
              <Cargando variante="control" texto={tx("el micrófono")} />
            ) : (
              <Ionicons
                name={silencio ? "mic-off" : "mic"}
                size={28}
                color={silencio ? theme.colors.textInverse : theme.colors.text}
              />
            )}
          </Pressable>
          <Text className="text-xs text-gray-600">
            {silencio ? tx("Micrófono apagado") : tx("Silenciar")}
          </Text>
        </View>

        {onAltavoz ? (
          <View className="items-center gap-1.5">
            <Pressable
              onPress={() => void esperar(onAltavoz, setCambiandoSalida)}
              disabled={cambiandoSalida || colgando}
              accessibilityRole="button"
              accessibilityLabel={altavoz ? tx("Quitar el altavoz") : tx("Poner el altavoz")}
              aria-pressed={altavoz}
              aria-busy={cambiandoSalida}
              accessibilityState={{ selected: altavoz, busy: cambiandoSalida }}
              className="h-16 w-16 items-center justify-center rounded-full"
              style={{
                backgroundColor: altavoz ? theme.colors.text : theme.colors.bgMuted,
                borderWidth: 1,
                borderColor: theme.colors.border,
              }}
            >
              {cambiandoSalida ? (
                <Cargando variante="control" texto={tx("el altavoz")} />
              ) : (
                <Ionicons
                  name={altavoz ? "volume-high" : "volume-low"}
                  size={28}
                  color={altavoz ? theme.colors.textInverse : theme.colors.text}
                />
              )}
            </Pressable>
            <Text className="text-xs text-gray-600">
              {altavoz ? tx("Altavoz activado") : tx("Altavoz")}
            </Text>
          </View>
        ) : null}

        <View className="items-center gap-1.5">
          <Pressable
            onPress={() => void esperar(onColgar, setColgando)}
            disabled={colgando}
            accessibilityRole="button"
            accessibilityLabel={tx("Colgar")}
            aria-busy={colgando}
            accessibilityState={{ busy: colgando, disabled: colgando }}
            className="h-16 w-16 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.colors.danger, opacity: colgando ? 0.6 : 1 }}
          >
            {colgando ? (
              <Cargando variante="control" texto={tx("la llamada")} />
            ) : (
              <Ionicons
                name="call"
                size={28}
                color={theme.colors.textInverse}
                style={{ transform: [{ rotate: "135deg" }] }}
              />
            )}
          </Pressable>
          <Text className="text-xs text-gray-600">{colgando ? tx("Colgando…") : tx("Colgar")}</Text>
        </View>
      </View>
    </View>
  );
}
