import { tx } from "@/shared/idioma";
import { Pressable, Text, View } from "react-native";
import { SegunLaCarga } from "@/shared/components";
import { useCondominioActivo, useNavegacion } from "@/shared/hooks";
import { CarruselCuotas } from "@/features/inquilino-lider/components";
import { useRecaudacionDeCuotas } from "@/features/inquilino-lider/hooks";

/**
 * La recaudación de la cuota de administración en el Inicio de la
 * administración (22/12/2026, FigJam #12): el mismo carrusel del Cuadro de
 * Honor, con el enlace para ver el detalle allí. Si la base dice que no la
 * puede ver, no se pinta ni el hueco.
 */
export function RecaudacionDelEdificio() {
  const navigation = useNavegacion();
  const condominioId = useCondominioActivo() ?? "";
  const { veRecaudacion, historial, cargaPermiso, cargaCarrusel } =
    useRecaudacionDeCuotas(condominioId, true);

  return (
    <SegunLaCarga estado={cargaPermiso} texto={tx("la recaudación")} forma="tarjetas" cuantos={1} enLinea>
      {veRecaudacion ? (
        <View className="gap-2">
          <SegunLaCarga estado={cargaCarrusel} texto={tx("las cuotas")} forma="tarjetas" cuantos={1} enLinea>
            <CarruselCuotas historial={historial} />
          </SegunLaCarga>
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            onPress={() => navigation.navigate("CuadroHonor")}
            className="self-center px-4 py-2"
          >
            <Text className="text-sm font-semibold text-primary-dark underline">
              {tx("Ver el detalle en el Cuadro de Honor")}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </SegunLaCarga>
  );
}
