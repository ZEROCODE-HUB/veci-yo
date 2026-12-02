import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { Guardia } from "@/shared/types";
import { desdeLaBase, formatDate } from "@/shared/utils";
import type { InvitacionDeGuardia } from "../../services/seguridad.repo";
import { isOnShift } from "../../helpers/seguridad.helpers";
import { formatRangoHoras } from "@/shared/utils";
import { Button, ConfirmacionEnLinea } from "@/shared/components";
import { useLista } from "@/shared/hooks/useLista";

export function GuardiasList({
  guardias,
  invitaciones = [],
  onMenu,
  onRevocar,
  revocando,
}: {
  guardias: Guardia[];
  /** Quienes fueron invitados y todavía no aceptaron. */
  invitaciones?: InvitacionDeGuardia[];
  onMenu: (guardia: Guardia) => void;
  /** `false` si falló: la pregunta se queda abierta. */
  onRevocar?: (invitacionUuid: string) => Promise<boolean>;
  /** La invitación que se está revocando. */
  revocando?: string;
}) {
  // Revocar pregunta antes: actuaba al primer toque (27/10/2026).
  const [porRevocar, setPorRevocar] = useState<string | null>(null);
  const cargos = useLista("cargos_de_porteria");
  return (
    <View className="gap-3">
      {invitaciones.map((invitacion) => (
        <View
          key={invitacion.uuid}
          className="rounded-2xl bg-white p-4 gap-2 border border-amber-300"
        >
          <View className="flex-row items-start gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-amber-50">
              <Text className="text-xl">✉️</Text>
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-gray-900">
                {invitacion.nombre || invitacion.correo}
              </Text>
              <Text className="text-sm text-gray-500">{invitacion.correo}</Text>
              <Text className="mt-1 text-xs font-semibold text-amber-700">
                {tx`Invitación pendiente · vence el ${formatDate(desdeLaBase(invitacion.expiraEn))}`}
              </Text>
            </View>
          </View>
          {onRevocar && porRevocar === invitacion.uuid ? (
            <ConfirmacionEnLinea
              pregunta={tx`¿Revocar la invitación de ${invitacion.nombre || invitacion.correo}? Su enlace dejará de valer y no podrá entrar con él.`}
              confirmar={tx("Sí, revocar")}
              onCancelar={() => setPorRevocar(null)}
              // Espera a la base: un segundo toque mandaba otra revocación.
              ocupado={revocando === invitacion.uuid}
              onConfirmar={() => {
                void onRevocar(invitacion.uuid).then(
                  (ok) => ok && setPorRevocar(null),
                );
              }}
            />
          ) : onRevocar ? (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => setPorRevocar(invitacion.uuid)}
            >
              <Text>{tx("Revocar invitación")}</Text>
            </Button>
          ) : null}
        </View>
      ))}
      {guardias.map((guardia) => (
        <View
          key={guardia.id}
          className={`rounded-2xl bg-white p-4 gap-3 border ${isOnShift(guardia) ? "border-green-500" : "border-gray-100"}`}
        >
          <View className="flex-row items-start gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-gray-100">
              <Text className="text-xl">👤</Text>
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-gray-900">
                {guardia.nombre}
              </Text>
              {/* El cargo, como lo ven los vecinos al elegir a quién escribir
                  (17/11/2026). Vacío cuenta como «Seguridad». */}
              <Text className="text-sm text-gray-500">
                {cargos.etiquetaDe(guardia.cargo || "seguridad")}
              </Text>
              {/* Sin documento cargado se pintaba el icono a secas, que parece
                  un dato roto en vez de un dato que falta. */}
              {guardia.cedula ? (
                <Text className="text-sm text-gray-500">🪪 {guardia.cedula}</Text>
              ) : (
                <Text className="text-sm text-gray-400">{tx("Sin documento cargado")}</Text>
              )}
              {/* Pintaba `turnos[0]`: un guardia con tres turnos mostraba uno,
                  y el administrador no podia ver cuando trabaja su personal.
                  Los turnos vienen ya ordenados por dia desde el repositorio. */}
              {guardia.turnos.length === 0 ? (
                /* Sin horario cuenta como de turno siempre: los vecinos
                   pueden escribirle a cualquier hora (17/11/2026). */
                <Text className="mt-1 text-sm text-gray-500">
                  {tx("Sin horario cargado: recibe mensajes a cualquier hora")}
                </Text>
              ) : (
                guardia.turnos.map((turno) => (
                  <Text
                    key={turno.uuid ?? `${turno.dia}-${turno.horaInicio}`}
                    className="mt-1 text-sm text-gray-500"
                  >
                    {turno.dia} · {formatRangoHoras(turno.horaInicio, turno.horaFin)}
                  </Text>
                ))
              )}
            </View>
            <Pressable
              hitSlop={10}
              accessibilityLabel={tx`Opciones de ${guardia.nombre}`}
              onPress={() => onMenu(guardia)}
              className="p-1"
            >
              <Ionicons name="ellipsis-vertical" size={21} color={theme.colors.textSecondary} />
            </Pressable>
          </View>
          <View className="flex-row gap-2">
            <CommunicationBadge
              label="Chat"
              enabled={guardia.permisoChat ?? true}
            />
            <CommunicationBadge
              label={tx("Llamadas")}
              enabled={guardia.permisoLlamadas ?? true}
            />
            <CommunicationBadge
              label={tx("Aprueba reservas")}
              enabled={guardia.permisoReservas ?? false}
            />
          </View>
        </View>
      ))}
      {!guardias.length && !invitaciones.length && (
        <Text className="py-8 text-center text-sm text-gray-500">
          {tx("No hay guardias que coincidan con los filtros.")}
        </Text>
      )}
    </View>
  );
}

function CommunicationBadge({
  label,
  enabled,
}: {
  label: string;
  enabled: boolean;
}) {
  return (
    <View
      className={`rounded-full px-2 py-1 ${enabled ? "bg-green-50" : "bg-gray-100"}`}
    >
      <Text
        className={`text-xs font-semibold ${enabled ? "text-green-700" : "text-gray-500"}`}
      >
        {label} {enabled ? "✓" : "✗"}
      </Text>
    </View>
  );
}
