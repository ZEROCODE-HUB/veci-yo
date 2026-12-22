import { tx } from "@/shared/idioma";
import { Pressable, Text, View } from "react-native";
import { SegunLaCarga, type EstadoDeLaCarga } from "@/shared/components";
import { useNavegacion } from "@/shared/hooks";
import { navigateToRoute } from "@/navigation/helpers/navigation.helpers";
import { IngresosSalidasTable, type IngresoSalidaItem } from "./IngresosSalidasTable";

interface Props {
  filas: IngresoSalidaItem[];
  carga: EstadoDeLaCarga;
  /** La portería tiene además el acceso a las reservas (29/10/2026). */
  conReservas: boolean;
  puedeAprobarReservas: boolean;
}

/**
 * «Ingresos, salidas y reservas» del día con sus botones. La administración
 * lo ve dentro de la tarjeta de tráfico (22/12/2026, FigJam #12) y la
 * portería en su propia tarjeta, más abajo.
 */
export function IngresosSalidasYReservas({ filas, carga, conReservas, puedeAprobarReservas }: Props) {
  const navigation = useNavegacion();
  return (
    <View className="gap-3">
      {/*
        Con `flex-wrap`: en un celular de 320, o con la letra grande,
        «Ver detalle» y «Registrar» no caben junto al título y se salían
        de la tarjeta; ahora bajan a la línea de abajo (auditoría de
        responsividad, 25/10/2026).
      */}
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text className="text-lg font-bold text-gray-900">
          {tx("Ingresos, salidas y reservas")}
        </Text>
        <View className="flex-row gap-2">
          <Pressable
            hitSlop={8}
            onPress={() => navigateToRoute(navigation, "Visitas")}
            className="px-3.5 py-1.5 rounded-full bg-primary"
          >
            <Text className="text-xs font-semibold text-white">{tx("Ver detalle")}</Text>
          </Pressable>
          {/*
            La portería vuelve a registrar amigos o familia y profesionales
            temporales (16/11/2026; se le había quitado el 01/11).
          */}
          <Pressable
            hitSlop={8}
            onPress={() => navigateToRoute(navigation, "VisitasNuevo")}
            className="px-3.5 py-1.5 rounded-full bg-secondary"
          >
            <Text className="text-xs font-semibold text-white">{tx("Registrar")}</Text>
          </Pressable>
          {conReservas ? (
            <Pressable
              hitSlop={8}
              onPress={() => navigateToRoute(navigation, "ReservasPorteria")}
              className="px-3.5 py-1.5 rounded-full border border-primary"
            >
              <Text className="text-xs font-semibold text-primary">
                {puedeAprobarReservas ? tx("Aprobaciones") : tx("Reservas")}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Sin esto, mientras cargaba se leía «Hoy no hay ingresos…» (13/11/2026). */}
      <SegunLaCarga estado={carga} texto={tx("los ingresos y salidas")} forma="filas" cuantos={3} enLinea>
        <IngresosSalidasTable data={filas} vacio={tx("Hoy no hay ingresos, salidas ni reservas")} />
      </SegunLaCarga>
    </View>
  );
}
