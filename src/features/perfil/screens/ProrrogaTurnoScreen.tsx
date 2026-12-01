import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { theme } from "@/config";
import { Button, Cargando } from "@/shared/components";
import { ScreenLayout } from "@/shared/layouts";
import { useParametros } from "@/shared/hooks";
import { useAuthStore, useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { obtenerDetalleDeProrroga, resolverProrroga } from "../services/prorroga.repo";

const ESTADO: Record<string, string> = {
  pendiente: "Esperando respuesta",
  aceptada: "Aprobada",
  rechazada: "Rechazada",
};

/**
 * El detalle de una prórroga de turno, al que lleva el aviso (Para Claude 178,
 * 30/10/2026): quién la pide, hasta qué hora y por qué. La administración la
 * acepta o la rechaza; el guardia ve en qué quedó.
 */
export function ProrrogaTurnoScreen() {
  const { id } = useParametros("ProrrogaTurno");
  const rolActivo = useAuthStore((s) => s.rolActivo);
  const addToast = useUIStore((s) => s.addToast);
  const client = useQueryClient();
  const clave = ["prorroga-turno", id];
  const detalle = useQuery({ queryKey: clave, queryFn: () => obtenerDetalleDeProrroga(id) });

  const responder = useMutation({
    mutationFn: (acepta: boolean) => resolverProrroga(id, acepta),
    onSuccess: (_d, acepta) => {
      addToast(acepta ? tx("Prórroga aceptada") : tx("Prórroga rechazada"), "success");
      void client.invalidateQueries({ queryKey: clave });
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo responder la prórroga")), "error"),
  });

  const p = detalle.data;
  return (
    <ScreenLayout withScroll>
      {detalle.isLoading ? <Cargando variante="enLinea" texto={tx("la prórroga")} /> : null}
      {detalle.isError ? (
        <Text className="text-sm text-gray-500">
          {mensajeDeError(detalle.error, tx("No se pudo cargar la prórroga"))}
        </Text>
      ) : null}
      {detalle.isSuccess && !p ? (
        <Text className="text-sm text-gray-500">{tx("Esta prórroga ya no está disponible.")}</Text>
      ) : null}
      {p ? (
        <View className="gap-3 rounded-2xl p-4" style={{ backgroundColor: theme.colors.bgCard }}>
          <Text className="text-base font-bold text-gray-900">{tx("Solicitud de prórroga")}</Text>
          <Text className="text-sm text-gray-900">{tx`Guardia: ${p.guardia}`}</Text>
          <Text className="text-sm text-gray-900">{tx`Hasta: ${p.hastaHora} del ${p.hastaFecha}`}</Text>
          <Text className="text-sm text-gray-900">{tx`Motivo: ${p.motivo}`}</Text>
          <Text className="text-xs text-gray-500">
            {tx`Pedida el ${p.pedidaFecha} a las ${p.pedidaHora} · ${ESTADO[p.estado] ?? p.estado}`}
          </Text>
          {p.estado === "pendiente" && rolActivo === "administrador" ? (
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button
                  variant="danger"
                  fullWidth
                  disabled={responder.isPending}
                  onPress={() => responder.mutate(false)}
                >
                  {tx("Rechazar")}
                </Button>
              </View>
              <View className="flex-1">
                <Button
                  fullWidth
                  disabled={responder.isPending}
                  loading={responder.isPending}
                  onPress={() => responder.mutate(true)}
                >
                  {tx("Aceptar")}
                </Button>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </ScreenLayout>
  );
}
