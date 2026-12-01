import { tx } from "@/shared/idioma";
import { BottomSheet, BottomSheetOption, Button, Modal } from "@/shared/components";
import { Text, View } from "react-native";
import type { Guardia } from "@/shared/types";
import { formatRangoHoras } from "@/shared/utils";

type Props = {
  menuGuardia: Guardia | null;
  deleteTarget: Guardia | null;
  onCloseMenu: () => void;
  onEdit: (guardia: Guardia) => void;
  onManageShifts: (guardia: Guardia) => void;
  onRequestDelete: (guardia: Guardia) => void;
  onCloseDelete: () => void;
  onConfirmDelete: () => void;
  /** La baja en curso: «Aceptar» gira y la ventana espera a la base. */
  borrando?: boolean;
};

export function SeguridadActionOverlays({
  menuGuardia,
  deleteTarget,
  onCloseMenu,
  onEdit,
  onManageShifts,
  onRequestDelete,
  onCloseDelete,
  onConfirmDelete,
  borrando = false,
}: Props) {
  return (
    <>
      <BottomSheet visible={!!menuGuardia} onClose={onCloseMenu}>
        <BottomSheetOption
          label={tx("Editar")}
          onPress={() => menuGuardia && onEdit(menuGuardia)}
        />
        <BottomSheetOption
          label={tx("Gestionar turnos")}
          onPress={() => menuGuardia && onManageShifts(menuGuardia)}
        />
        <BottomSheetOption
          label={tx("Eliminar")}
          variant="danger"
          onPress={() => menuGuardia && onRequestDelete(menuGuardia)}
        />
      </BottomSheet>

      <Modal
        visible={!!deleteTarget}
        onClose={onCloseDelete}
        title={tx("Eliminar guardia")}
      >
        <View className="gap-4">
          <Text className="text-base text-center text-gray-700">
            {tx("¿Seguro que deseas eliminar este guardia?")}
          </Text>
          {deleteTarget && (
            <View className="rounded-2xl border border-primary p-4 gap-2">
              <Text className="text-base font-bold text-gray-900">
                {deleteTarget.nombre}
              </Text>
              {deleteTarget.cedula ? (
                <Text className="text-sm text-gray-500">
                  🪪 {deleteTarget.cedula}
                </Text>
              ) : null}
              <Text className="text-sm text-gray-500">
                {tx`Horario:  ${deleteTarget.turnos
                  .map(
                    (turno) =>
                      `${turno.dia} ${formatRangoHoras(turno.horaInicio, turno.horaFin)}`,
                  )
                  .join(" · ")}`}
              </Text>
            </View>
          )}
          <Button fullWidth onPress={onConfirmDelete} loading={borrando}>
            {tx("Aceptar")}
          </Button>
          <Button fullWidth variant="ghost" onPress={onCloseDelete}>
            {tx("Cancelar")}
          </Button>
        </View>
      </Modal>
    </>
  );
}
