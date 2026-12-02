import { tx } from "@/shared/idioma";
import React from "react";
import { Linking, Text, View } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { theme } from "@/config";
import { Button, Cargando, Modal } from "@/shared/components";
import { useCondominioActivo, useNavegacion } from "@/shared/hooks";
import { useAuthStore, useUIStore } from "@/stores";
import { abrirChatConLaOficina } from "@/features/home/services/chat.repo";
import { mensajeDeError } from "@/shared/utils/error.util";
import { PERMISOS_COADMIN } from "@/features/administrador/types/coadministradores";
import { numeroParaMarcar } from "@/features/directorio/helpers/contactos";
import { obtenerEquipoDelEdificio, type MiembroDelEquipo } from "../../services/equipo.repo";

export type QueEquipo = "oficina" | "guardias";

interface Props {
  que: QueEquipo | null;
  onClose: () => void;
}

/** Los permisos de un coadministrador que tiene puestos; sin clave cuenta como puesto, como en la base. */
function permisosPuestos(miembro: MiembroDelEquipo): string[] {
  return PERMISOS_COADMIN.filter(([clave]) => miembro.permisos[clave] !== false).map(
    ([, etiqueta]) => etiqueta,
  );
}

/**
 * Los dos listados de «Gestión y Renta Corta» (Para Claude 190 y 191,
 * 30/10/2026): la oficina --administración y coadministradores, con sus
 * permisos-- y los guardias, con su horario. A un guardia se le puede llamar
 * o escribir solo si está de turno y tiene ese permiso puesto.
 *
 * Desde el 03/11/2026 (Para Claude 208) la oficina también: «Llamar» si no
 * apagó las llamadas y tiene teléfono, y «Chat», que abre la conversación con
 * esa persona, si recibe mensajes (la base lo decide en `equipo_del_edificio`).
 */
export function EquipoDelEdificioModal({ que, onClose }: Props) {
  const condominioId = useCondominioActivo() ?? "";
  const navigation = useNavegacion();
  const equipo = useQuery({
    queryKey: ["equipo-del-edificio", condominioId],
    queryFn: () => obtenerEquipoDelEdificio(condominioId),
    enabled: Boolean(que) && Boolean(condominioId),
  });

  const lista = (equipo.data ?? []).filter((m) =>
    que === "guardias" ? m.rol === "guardia" : m.rol !== "guardia",
  );

  const yo = useAuthStore((s) => s.usuarioId);
  const addToast = useUIStore((s) => s.addToast);
  const abrirChat = useMutation({
    mutationFn: (usuarioId: string) => abrirChatConLaOficina({ condominioId, usuarioId }),
    onSuccess: (conversacionId) => {
      onClose();
      navigation.navigate("ChatConversacion", { conversationId: conversacionId });
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo abrir el chat")), "error"),
  });

  const llamar = (m: MiembroDelEquipo) => {
    if (!m.telefono) return;
    void Linking.openURL(`tel:${numeroParaMarcar(m.codigoPais, m.telefono).replace(/\s/g, "")}`);
  };

  return (
    <Modal
      visible={que !== null}
      onClose={onClose}
      title={que === "guardias" ? tx("Guardias") : tx("Directorio Oficina y Administración")}
    >
      {equipo.isLoading ? <Cargando variante="enLinea" texto={tx("el equipo")} /> : null}
      {equipo.isError ? (
        <Text className="text-sm text-gray-500">
          {mensajeDeError(equipo.error, tx("No se pudo cargar el equipo"))}
        </Text>
      ) : null}
      {equipo.isSuccess && lista.length === 0 ? (
        <Text className="text-sm text-gray-500">
          {que === "guardias" ? tx("No hay guardias registrados.") : tx("No hay nadie en la oficina.")}
        </Text>
      ) : null}

      <View className="gap-3">
        {lista.map((m) => (
          <View
            key={m.membresiaId}
            className="gap-1 rounded-2xl p-3"
            style={{ backgroundColor: theme.colors.bgMuted }}
          >
            <Text className="text-sm font-bold text-gray-900">{m.nombre}</Text>
            <Text className="text-xs text-gray-500">
              {m.rol === "administrador"
                ? tx("Administrador")
                : m.rol === "coadministrador"
                  ? "Coadministrador"
                  : m.deTurno
                    ? tx("Guardia · de turno ahora")
                    : tx("Guardia · fuera de turno")}
            </Text>
            {m.correo ? <Text className="text-xs text-gray-700">✉️ {m.correo}</Text> : null}
            {m.telefono ? (
              <Text className="text-xs text-gray-700">
                📞 {numeroParaMarcar(m.codigoPais, m.telefono)}
              </Text>
            ) : null}

            {m.rol === "administrador" ? (
              <Text className="text-xs text-gray-700">{tx("Permisos: todos")}</Text>
            ) : null}
            {m.rol === "coadministrador" ? (
              <Text className="text-xs text-gray-700">
                {tx`Permisos: ${permisosPuestos(m).join(" · ") || "ninguno"}`}
              </Text>
            ) : null}

            {m.rol !== "guardia" && m.usuarioId !== yo ? (
              <>
                <View className="mt-1 flex-row flex-wrap gap-2">
                  {m.recibeLlamadas && m.telefono ? (
                    <Button size="sm" variant="secondary" onPress={() => llamar(m)}>
                      {tx("Llamar")}
                    </Button>
                  ) : null}
                  {m.recibeChat && m.usuarioId ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={abrirChat.isPending && abrirChat.variables === m.usuarioId}
                      onPress={() => m.usuarioId && abrirChat.mutate(m.usuarioId)}
                    >
                      {tx("Chat")}
                    </Button>
                  ) : null}
                </View>
                {!m.recibeLlamadas || !m.telefono || !m.recibeChat ? (
                  <Text className="text-xs text-gray-500">
                    {[
                      !m.telefono
                        ? "Sin teléfono registrado."
                        : !m.recibeLlamadas
                          ? "Apagó las llamadas."
                          : null,
                      !m.recibeChat ? tx("No recibe mensajes del chat.") : null,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </Text>
                ) : null}
              </>
            ) : null}

            {m.rol === "guardia" ? (
              <>
                <Text className="text-xs text-gray-700">
                  {tx`Horario: ${m.horario ?? tx("sin horario puesto")}`}
                </Text>
                <View className="mt-1 flex-row flex-wrap gap-2">
                  {m.deTurno && m.recibeLlamadas && m.telefono ? (
                    <Button size="sm" variant="secondary" onPress={() => llamar(m)}>
                      {tx("Llamar")}
                    </Button>
                  ) : null}
                  {m.deTurno && m.recibeChat ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onPress={() => {
                        onClose();
                        navigation.navigate("Chat");
                      }}
                    >
                      {tx("Chat")}
                    </Button>
                  ) : null}
                </View>
                {!m.deTurno ? (
                  <Text className="text-xs text-gray-500">
                    {tx("Fuera de su turno no se le puede llamar ni escribir.")}
                  </Text>
                ) : null}
              </>
            ) : null}
          </View>
        ))}
      </View>
    </Modal>
  );
}
