import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { Button, Input, Modal, Select } from "@/shared/components/ui";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { useDatosDePaises } from "@/shared/hooks/useDatosDePaises";
import type { ListaDelPanel } from "../services/plataforma.repo";
import { useListasDeLaApp } from "../hooks/usePanelDeLaApp";
import { ConfirmarCambio } from "./ConfirmarCambio";

/**
 * Agregar una opción a una lista que lo admite. El código sale del nombre
 * («Servientrega Ltda.» → servientrega_ltda) y no cambia después. En una lista
 * por país, se elige el país entre los que operan.
 */
export function AgregarOpcion({ lista, onClose }: { lista: ListaDelPanel; onClose: () => void }) {
  const addToast = useUIStore((s) => s.addToast);
  const { agregar } = useListasDeLaApp();
  const { paisesDondeOpera } = useDatosDePaises();
  const [etiqueta, setEtiqueta] = useState("");
  const [pais, setPais] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  // Lo que falta se dice debajo de su campo al pulsar «Agregar».
  const [intento, setIntento] = useState(false);
  const faltaNombre = etiqueta.trim() === "";
  const faltaPais = lista.porPais && !pais;

  const confirmar = async () => {
    try {
      await agregar.mutateAsync({ catalogo: lista.catalogo, etiqueta: etiqueta.trim(), pais });
      addToast(tx("Opción agregada"), "success");
      onClose();
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo agregar la opción")), "error");
      setConfirmando(false);
    }
  };

  return (
    <Modal visible onClose={onClose} title={tx`Agregar a ${lista.titulo}`}>
      <View className="gap-3 p-4">
        {confirmando ? (
          <ConfirmarCambio
            cambios={[{ que: "Opción nueva", antes: "", despues: `${etiqueta.trim()}${pais ? ` (${pais})` : ""}` }]}
            riesgoAlto={lista.riesgo === "alto"}
            guardando={agregar.isPending}
            onConfirmar={() => void confirmar()}
            onVolver={() => setConfirmando(false)}
          />
        ) : (
          <>
            <Input
              label={tx("Nombre *")}
              value={etiqueta}
              onChangeText={setEtiqueta}
              error={intento && faltaNombre ? tx("Escribe el nombre de la opción") : undefined}
            />
            {lista.porPais ? (
              <Select
                label={tx("País *")}
                explicacion={tx("Esta lista cambia según el país: la opción solo aparece en los edificios de ese país.")}
                value={pais}
                options={paisesDondeOpera.map((c) => ({ value: c, label: c }))}
                onChange={(v) => setPais(String(v))}
                placeholder={tx("Elige el país")}
                error={intento && faltaPais ? tx("Elige el país") : undefined}
              />
            ) : null}
            <Text className="text-xs text-gray-500">{tx("Sale encendida y al final de la lista.")}</Text>
            <Button
              fullWidth
              onPress={() => {
                if (faltaNombre || faltaPais) {
                  setIntento(true);
                  return;
                }
                setConfirmando(true);
              }}
            >
              {tx("Agregar")}
            </Button>
          </>
        )}
      </View>
    </Modal>
  );
}
