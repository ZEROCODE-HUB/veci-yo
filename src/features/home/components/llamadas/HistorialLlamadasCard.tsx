import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React from "react";
import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { LlamadaHistorial } from "@/shared/types";
import { SegunLaCarga, type EstadoDeLaCarga } from "@/shared/components";

interface HistorialLlamadasCardProps {
  historial: LlamadaHistorial[];
  persona: string;
  /** Mientras llega, «Sin llamadas registradas» no es verdad todavía. */
  carga?: EstadoDeLaCarga;
}

export function HistorialLlamadasCard({
  historial,
  carga = { cargando: false },
}: HistorialLlamadasCardProps) {
  return (
    <View
      className="rounded-2xl p-4"
      style={{
        backgroundColor: theme.colors.bgCard,
        shadowColor: theme.colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <Text className="text-sm font-semibold text-gray-900 mb-2.5">
        {tx("Historial de llamadas")}
      </Text>
      <SegunLaCarga estado={carga} texto={tx("el historial de llamadas")} forma="lineas" enLinea>
        {historial.length === 0 ? (
          <Text
            className="text-xs text-center py-2"
            style={{ color: theme.colors.textMuted }}
          >
            {tx("Sin llamadas registradas")}
          </Text>
        ) : (
          historial.map((llamada) => (
            <View
              key={llamada.id}
              className="flex-row justify-between items-center py-2"
              style={{
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.borderLight,
              }}
            >
              <View className="flex-row items-center gap-1.5">
                <Ionicons
                  name={llamada.tipo === "perdida" ? "call-outline" : "call"}
                  size={14}
                  color={
                    llamada.tipo === "perdida"
                      ? theme.colors.danger
                      : theme.colors.success
                  }
                />
                <Text className="text-xs text-gray-900">
                  {llamada.fecha} {llamada.hora}
                </Text>
              </View>
              <Text
                className="text-xs font-medium"
                style={{
                  color:
                    llamada.tipo === "perdida"
                      ? theme.colors.danger
                      : theme.colors.success,
                }}
              >
                {llamada.tipo === "perdida" ? tx("Perdida") : tx("Saliente")}
              </Text>
            </View>
          ))
        )}
      </SegunLaCarga>
    </View>
  );
}
