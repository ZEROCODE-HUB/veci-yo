import { tx } from "@/shared/idioma";
import { Text, View } from "react-native";
import { Button } from "@/shared/components";
import type { PestanaDeArquitectura, ResumenDeCuadra, Semaforo } from "../../helpers/cuadraTodo";

const ESTILO: Record<Semaforo, { fondo: string; borde: string; punto: string; texto: string }> = {
  verde: { fondo: "bg-green-50", borde: "border-green-500", punto: "bg-green-500", texto: "text-green-700" },
  amarillo: { fondo: "bg-yellow-50", borde: "border-yellow-500", punto: "bg-yellow-500", texto: "text-yellow-700" },
  rojo: { fondo: "bg-red-50", borde: "border-red-500", punto: "bg-red-500", texto: "text-red-700" },
};

const TITULO: Record<Semaforo, () => string> = {
  verde: () => tx("Todo cuadra"),
  amarillo: () => tx("Falta enlazar algo"),
  rojo: () => tx("Hay datos que se contradicen"),
};

const NOMBRE_DE_PESTANA: Record<PestanaDeArquitectura, () => string> = {
  Garitas: () => tx("Ir a Garitas"),
  Niveles: () => tx("Ir a Niveles"),
  Torres: () => tx("Ir a Torres"),
};

/**
 * «¿Cuadra todo?» (10/12/2026): el semáforo de lo que quedó suelto entre
 * garitas, niveles, torres y estacionamientos, con un botón en cada aviso que
 * lleva a la pestaña donde se arregla.
 */
export function CuadraTodoTab({
  resumen,
  onIr,
}: {
  resumen: ResumenDeCuadra;
  onIr: (pestana: PestanaDeArquitectura) => void;
}) {
  const estilo = ESTILO[resumen.semaforo];
  return (
    <View className="gap-3">
      <View className={`flex-row items-center gap-3 rounded-2xl border p-4 ${estilo.fondo} ${estilo.borde}`}>
        <View className={`h-5 w-5 rounded-full ${estilo.punto}`} />
        <View className="flex-1">
          <Text className={`text-base font-bold ${estilo.texto}`}>{TITULO[resumen.semaforo]()}</Text>
          {resumen.semaforo === "verde" ? (
            <Text className="text-sm text-gray-500">
              {tx("Las garitas, los niveles y las torres están enlazados entre sí.")}
            </Text>
          ) : null}
        </View>
      </View>
      {resumen.hallazgos.map((h) => {
        const e = ESTILO[h.semaforo];
        return (
          <View key={h.clave} className="gap-2 rounded-2xl border border-gray-200 bg-white p-4">
            <View className="flex-row items-start gap-3">
              <View className={`mt-1 h-3 w-3 rounded-full ${e.punto}`} />
              <View className="flex-1 gap-1">
                <Text className="text-sm font-semibold text-gray-900">{h.texto}</Text>
                {h.detalle ? <Text className="text-xs text-gray-500">{h.detalle}</Text> : null}
              </View>
            </View>
            <Button size="sm" variant="secondary" onPress={() => onIr(h.pestana)}>
              {NOMBRE_DE_PESTANA[h.pestana]()}
            </Button>
          </View>
        );
      })}
    </View>
  );
}
