import { tx } from "@/shared/idioma";
import { useState } from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { Button, Modal } from "@/shared/components";
import type { SeleccionDeViviendas } from "@/features/directorio/hooks/useSeleccionDeViviendas";
import type { ResultadoDelBorrado } from "../../services/arquitectura.repo";
import { lineasDelBorrado } from "../../helpers/borradoDeViviendas";

/**
 * Eliminar varios departamentos de una torre de una vez (22/12/2026, FigJam
 * #9: «cree 260 depas pero no puedo editar esa cantidad»).
 *
 * El botón va fijo abajo mientras se selecciona, pregunta cuántos antes de
 * hacerlo y después dice qué pasó con cada grupo: borrados, ocultos por tener
 * historial o sin tocar por tener residentes. Si la torre se queda vacía,
 * ofrece eliminarla también.
 */
export function EliminarEnBloque({
  seleccion,
  nombreDeLaTorre,
  totalEnLaTorre,
  onEliminar,
  onEliminarTorre,
}: {
  seleccion: SeleccionDeViviendas;
  nombreDeLaTorre: string;
  /** Los departamentos que tiene la torre ahora, para saber si queda vacía. */
  totalEnLaTorre: number;
  /** El resultado de la base, o null si falló (el aviso ya salió). */
  onEliminar: (ids: string[]) => Promise<ResultadoDelBorrado | null>;
  /** `true` si se eliminó. */
  onEliminarTorre: () => Promise<boolean>;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [resultado, setResultado] = useState<{ r: ResultadoDelBorrado; quedan: number } | null>(null);
  const [borrandoTorre, setBorrandoTorre] = useState(false);
  const cuantos = seleccion.elegidas.length;

  const eliminar = async () => {
    setBorrando(true);
    const ids = seleccion.elegidas.map((u) => u.uuid ?? "").filter(Boolean);
    const r = await onEliminar(ids);
    setBorrando(false);
    if (!r) return;
    setConfirmando(false);
    seleccion.terminar();
    setResultado({ r, quedan: totalEnLaTorre - r.borradas - r.ocultas });
  };

  const eliminarTorre = async () => {
    setBorrandoTorre(true);
    const ok = await onEliminarTorre();
    setBorrandoTorre(false);
    if (ok) setResultado(null);
  };

  return (
    <>
      {seleccion.activa ? (
        <View
          style={{
            padding: 12,
            backgroundColor: theme.colors.bgCard,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}
        >
          <Button variant="danger" fullWidth disabled={cuantos === 0} onPress={() => setConfirmando(true)}>
            <Text>{tx`Eliminar (${cuantos})`}</Text>
          </Button>
        </View>
      ) : null}

      <Modal visible={confirmando} onClose={() => setConfirmando(false)} title={tx("Eliminar departamentos")}>
        <View className="gap-4">
          <Text className="text-base text-center text-gray-900">
            {cuantos === 1
              ? tx`¿Eliminar 1 departamento de ${nombreDeLaTorre}?`
              : tx`¿Eliminar ${cuantos} departamentos de ${nombreDeLaTorre}?`}
          </Text>
          <Text className="text-sm text-gray-700">
            {tx("Los que nunca se usaron se borran y su número queda libre. Los que tienen historial (residentes, visitas o pagos anteriores) se ocultan y su historial se guarda. Los que tienen residentes ahora no se tocan.")}
          </Text>
          <Button variant="danger" fullWidth loading={borrando} onPress={() => void eliminar()}>
            <Text>{cuantos === 1 ? tx("Eliminar 1 departamento") : tx`Eliminar ${cuantos} departamentos`}</Text>
          </Button>
          <Button variant="ghost" fullWidth onPress={() => setConfirmando(false)}>
            <Text>{tx("Cancelar")}</Text>
          </Button>
        </View>
      </Modal>

      <Modal visible={resultado !== null} onClose={() => setResultado(null)} title={tx("Resultado")}>
        <View className="gap-3">
          {resultado
            ? lineasDelBorrado(resultado.r).map((linea) => (
                <Text key={linea} className="text-sm text-gray-900">
                  {linea}
                </Text>
              ))
            : null}
          {resultado && resultado.quedan === 0 ? (
            <>
              <Text className="text-sm font-semibold text-gray-900">
                {tx`${nombreDeLaTorre} quedó sin departamentos.`}
              </Text>
              <Button variant="danger" fullWidth loading={borrandoTorre} onPress={() => void eliminarTorre()}>
                <Text>{tx`Eliminar también ${nombreDeLaTorre}`}</Text>
              </Button>
            </>
          ) : null}
          <Button variant="ghost" fullWidth onPress={() => setResultado(null)}>
            <Text>{tx("Listo")}</Text>
          </Button>
        </View>
      </Modal>
    </>
  );
}
