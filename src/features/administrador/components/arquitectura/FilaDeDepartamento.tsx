import { trValor, tx } from "@/shared/idioma";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/config";
import { Badge, BottomSheet, BottomSheetOption, Button, Modal } from "@/shared/components";

/**
 * Un departamento en la lista de su torre (29/10/2026).
 *
 * El cliente pidió quitar la papelera y la flecha y dejar un ⋮ con «Editar»,
 * «Ver detalle» y «Eliminar», como en el prototipo. Eliminar sigue
 * preguntando antes.
 */
export function FilaDeDepartamento({
  titulo,
  subtitulo,
  estado,
  onEditar,
  onVerDetalle,
  onEliminar,
}: {
  titulo: string;
  subtitulo?: string;
  /** La etiqueta del estado («Pendiente de aceptar»), no el valor de la base. */
  estado?: string;
  onEditar: () => void;
  onVerDetalle: () => void;
  /** Si devuelve `false`, falló: la confirmación se queda abierta. */
  onEliminar: () => unknown;
}) {
  const [menu, setMenu] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  // Se espera al borrado: cerraba al pulsar y un fallo no se veía (13/11/2026).
  const [borrando, setBorrando] = useState(false);
  const borrar = async () => {
    setBorrando(true);
    const resultado = await Promise.resolve(onEliminar()).catch(() => false);
    setBorrando(false);
    if (resultado !== false) setConfirmando(false);
  };

  return (
    <>
      <Pressable onPress={onVerDetalle} className="flex-row items-center gap-3 border-b border-gray-100 py-3">
        <View className="flex-1">
          <Text className="text-sm font-semibold text-gray-900">{titulo}</Text>
          {subtitulo ? <Text className="text-xs text-gray-500 mt-1">{subtitulo}</Text> : null}
        </View>
        {estado ? <Badge status={estado}>{trValor(estado)}</Badge> : null}
        <Pressable
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={tx`Opciones de ${titulo}`}
          onPress={(event) => {
            event.stopPropagation();
            setMenu(true);
          }}
          className="p-2"
        >
          <Ionicons name="ellipsis-vertical" size={18} color={theme.colors.textSecondary} />
        </Pressable>
      </Pressable>

      {/* Pegado al «⋮», como un menú (25/11/2026). */}
      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        <BottomSheetOption
          label={tx("Editar")}
          onPress={() => {
            setMenu(false);
            onEditar();
          }}
        />
        <BottomSheetOption
          label={tx("Ver detalle")}
          onPress={() => {
            setMenu(false);
            onVerDetalle();
          }}
        />
        <BottomSheetOption
          label={tx("Eliminar")}
          variant="danger"
          onPress={() => {
            setMenu(false);
            setConfirmando(true);
          }}
        />
      </BottomSheet>

      <Modal visible={confirmando} onClose={() => setConfirmando(false)} title={tx("Eliminar")}>
        <View className="gap-4">
          <Text className="text-base text-center text-gray-900">
            {tx("¿Eliminar")}{" "}<Text className="font-bold">{titulo}</Text>?
          </Text>
          <Button
            variant="danger"
            fullWidth
            loading={borrando}
            onPress={() => void borrar()}
          >
            <Text>{tx("Eliminar")}</Text>
          </Button>
          <Button variant="ghost" fullWidth onPress={() => setConfirmando(false)}>
            <Text>{tx("Cancelar")}</Text>
          </Button>
        </View>
      </Modal>
    </>
  );
}
