import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { Button, Modal } from "@/shared/components";

/** Confirmar que se cancela una reserva de zona común. */
export function CancelarReservaDeZona({
  visible,
  onVolver,
  onCancelar,
  cancelando = false,
}: {
  visible: boolean;
  onVolver: () => void;
  onCancelar: () => void;
  /** La ventana espera a la base: se cierra cuando la cancelación salió. */
  cancelando?: boolean;
}) {
  return (
    <Modal visible={visible} onClose={onVolver} title={tx("Cancelar reserva")}>
      <View className="gap-4">
        <Text className="text-sm text-gray-600 text-center">
          {tx("¿Seguro que quieres cancelar esta reserva? La franja vuelve a quedar libre para otros vecinos.")}
        </Text>
        <View className="flex-row gap-3">
          <View className="flex-1">
            {/*
              «Volver» y no «Cancelar»: en este modal cancelar es justo lo que
              hace el otro boton, y dos botones con la misma palabra y efectos
              opuestos es peor que la palabra mal puesta de antes.
            */}
            <Button variant="secondary" onPress={onVolver} disabled={cancelando}>
              {tx("Volver")}
            </Button>
          </View>
          <View className="flex-1">
            <Button variant="danger" onPress={onCancelar} loading={cancelando}>
              {tx("Cancelar reserva")}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
