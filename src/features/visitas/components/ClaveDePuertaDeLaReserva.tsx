import { tx } from "@/shared/idioma";
import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Button, Input, SegunLaCarga } from "@/shared/components";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { useClavePuertaEstancia } from "../hooks/useClavePuertaEstancia";

interface Props {
  visitaId: string;
}

/**
 * La clave de la puerta de esta reserva (16/10/2026).
 *
 * La responsable de producto: «en cada reserva, un campo para la clave de la
 * puerta; solo el anfitrión la pone y solo la ve el huésped, en Alojamiento».
 * Si se deja vacía, el huésped ve la clave de la vivienda, la de siempre.
 */
export function ClaveDePuertaDeLaReserva({ visitaId }: Props) {
  const { addToast } = useUIStore();
  const { clave, estado, guardar } = useClavePuertaEstancia(visitaId);
  const [texto, setTexto] = useState("");

  useEffect(() => {
    setTexto(clave ?? "");
  }, [clave]);

  const cambiada = texto.trim() !== (clave ?? "");

  const alGuardar = async () => {
    try {
      await guardar.mutateAsync(texto);
      addToast(texto.trim() ? tx("Clave de la puerta guardada") : tx("Clave quitada"), "success");
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo guardar la clave")), "error");
    }
  };

  return (
    <View className="rounded-2xl bg-white p-4 gap-2 shadow-sm">
      <Text className="text-base font-bold text-gray-900">{tx("Clave de la puerta")}</Text>
      <Text className="text-xs text-gray-500">
        {tx("La clave para abrir la puerta del alojamiento, solo para esta reserva. Tu huésped la encuentra en la app, en «Mi alojamiento», a partir del día de llegada; nadie más la ve. Si la dejas en blanco, verá la clave general que pusiste en la configuración del alojamiento.")}
      </Text>
      {/*
        Mientras llega la clave, la silueta; si no llega, se dice. Un campo
        vacío habría hecho creer que no había ninguna puesta.
      */}
      <SegunLaCarga estado={estado} texto={tx("la clave")} forma="formulario" cuantos={1} enLinea>
        <Input
          label={tx("Clave de la puerta (opcional)")}
          value={texto}
          onChangeText={setTexto}
          placeholder={tx("Ej.: 4821#")}
          showEditIcon={false}
        />
        <Button size="sm" disabled={!cambiada} loading={guardar.isPending} onPress={alGuardar}>
          {tx("Guardar clave")}
        </Button>
      </SegunLaCarga>
    </View>
  );
}
