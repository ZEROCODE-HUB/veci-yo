import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { View } from "react-native";
import { Button, Input, Modal } from "@/shared/components";

interface Props {
  visible: boolean;
  enviando: boolean;
  onClose: () => void;
  /** Devuelve `true` si se guardó: entonces se vacía el mensaje. */
  onResolver: (mensaje: string) => Promise<boolean>;
}

/**
 * La ventana para resolver una PQRS, con su propio estado (11/12/2026).
 *
 * El mensaje vivía en la pantalla de detalle: cada tecla volvía a pintar la
 * pantalla entera y el `Modal`, y en web la caja se comía letras («Prueba» se
 * guardaba «Pruea», con «Maximum update depth exceeded» en la consola). Aquí
 * cada tecla solo repinta esta ventana.
 */
export function ResolverReclamoModal({ visible, enviando, onClose, onResolver }: Props) {
  const [mensaje, setMensaje] = useState("");

  const resolver = () => {
    if (!mensaje.trim() || enviando) return;
    void onResolver(mensaje.trim()).then((ok) => {
      if (ok) setMensaje("");
    });
  };

  return (
    <Modal visible={visible} onClose={onClose} title={tx("Resolver PQRS")}>
      <View className="gap-4">
        <Input
          label={tx("Mensaje de resolución*")}
          value={mensaje}
          onChangeText={setMensaje}
          placeholder={tx("Describe cómo se resolvió…")}
          multiline
        />
        <Button
          variant="primary"
          fullWidth
          disabled={!mensaje.trim()}
          loading={enviando}
          onPress={resolver}
        >
          {tx("Marcar como resuelta")}
        </Button>
      </View>
    </Modal>
  );
}
