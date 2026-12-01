import { Pressable, Text, View } from "react-native";
import { theme } from "@/config";
import { IDIOMAS, idiomaActual, tx } from "@/shared/idioma";
import { useCambiarIdioma } from "@/shared/hooks/useCambiarIdioma";

/**
 * Los idiomas de la app, cada uno con su propio nombre (01/12/2026). Cambiar
 * reinicia la app, que es instantáneo y la deja entera en el idioma nuevo.
 */
export function ElegirIdioma() {
  const { cambiar, cambiando } = useCambiarIdioma();
  if (IDIOMAS.length < 2) return null;
  return (
    <View className="flex-row flex-wrap justify-center gap-2" accessibilityRole="radiogroup" accessibilityLabel={tx("Idioma")}>
      {IDIOMAS.map((i) => {
        const elegido = i.codigo === idiomaActual();
        return (
          <Pressable
            key={i.codigo}
            onPress={() => cambiar(i.codigo)}
            disabled={cambiando || elegido}
            accessibilityRole="radio"
            accessibilityLabel={i.nombre}
            aria-checked={elegido}
            accessibilityState={{ checked: elegido }}
            className="rounded-full border px-4 py-2 active:opacity-70"
            style={{
              borderColor: elegido ? theme.colors.primary : theme.colors.border,
              backgroundColor: elegido ? theme.colors.primary : theme.colors.bgCard,
            }}
          >
            <Text
              className="text-sm font-semibold"
              style={{ color: elegido ? theme.colors.textInverse : theme.colors.text }}
            >
              {i.nombre}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
