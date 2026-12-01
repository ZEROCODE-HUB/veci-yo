import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { Button, SegunLaCarga } from "@/shared/components";
import { formatRangoHoras } from "@/shared/utils";
import { usePerfil } from "../../hooks/usePerfil";
import { useFueraDeTurno } from "../../hooks/useFueraDeTurno";

const FILA = { borderBottomWidth: 1, borderBottomColor: theme.colors.borderLight };

/**
 * El turno del guardia en su configuración.
 *
 * Decía siempre «En turno activo» y «Garita: Principal», escritos a mano, y
 * «Terminar turno» ponía una bandera en la memoria del teléfono (13/10/2026).
 * Ahora sale de su horario, con lo que cambie hoy.
 */
export function TurnoActual() {
  const { guardiaActual, cargaDelPuesto, turnoActual, terminarTurno, terminandoTurno } =
    usePerfil();
  const { fueraDeTurno, horario } = useFueraDeTurno();
  return (
    <View
      className="bg-white rounded-xl p-4"
      style={{
        shadowColor: theme.colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <Text className="text-base font-bold text-gray-900 text-center mb-3.5">{tx("Turno Actual")}</Text>
      {/* Decía «Sin turno en curso» mientras el puesto todavía no había llegado. */}
      <SegunLaCarga estado={cargaDelPuesto} texto={tx("tu turno")} forma="lineas" cuantos={2} enLinea>
        {turnoActual ? (
          <View className="gap-2">
            <View className="flex-row justify-between items-center py-2.5" style={FILA}>
              <Text className="text-sm text-gray-500">{tx("Estado")}</Text>
              <Text className="text-sm font-semibold" style={{ color: theme.colors.success }}>
                {tx`En turno · ${formatRangoHoras(turnoActual.horaInicio, turnoActual.horaFin)}`}
              </Text>
            </View>
            {guardiaActual?.garita ? (
              <View className="flex-row justify-between items-center py-2.5" style={FILA}>
                <Text className="text-sm text-gray-500">{tx("Portería")}</Text>
                <Text className="text-sm text-gray-900">{guardiaActual.garita}</Text>
              </View>
            ) : null}
            <View className="mt-3">
              <Button variant="danger" loading={terminandoTurno} onPress={() => terminarTurno()}>
                {tx("Terminar turno")}
              </Button>
            </View>
          </View>
        ) : (
          <View>
            <View className="flex-row justify-between items-center py-2.5">
              <Text className="text-sm text-gray-500">{tx("Estado")}</Text>
              <Text
                className="text-sm font-medium"
                style={{ color: fueraDeTurno ? theme.colors.badgeAmberText : theme.colors.textSecondary }}
              >
                {fueraDeTurno ? tx("Fuera de turno") : tx("Sin turno en curso")}
              </Text>
            </View>
            {/* Fuera de turno, cuándo le toca (Para Claude 164, 29/10/2026). */}
            {horario.length > 0 ? (
              <View className="gap-1 pt-1">
                <Text className="text-xs text-gray-500">{tx("Tu horario")}</Text>
                {horario.map((linea) => (
                  <Text key={linea} className="text-sm text-gray-900">
                    {linea}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        )}
      </SegunLaCarga>
    </View>
  );
}
