import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import { theme } from "@/config";
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Linking, RefreshControl, ScrollView, Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Cargando, ErrorAlCargar, Input, Modal } from "@/shared/components";
import { useAuthStore } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import { useCondominioActivo, useNavegacion } from "@/shared/hooks";
import { supabase } from "@/shared/services/supabase";
import { ahora, formatDateInput, formatTime } from "@/shared/utils";
import { estaEnCurso, horaMas } from "../helpers/ahoraEnLasZonas";
import { mensajeDeError } from "@/shared/utils/error.util";
import type { ReservaZona } from "@/shared/types";
import {
  actualizarReserva,
  cancelarReserva,
  obtenerReservas,
  resolverReserva,
  urlComprobante,
} from "../services/zonas.repo";

/** Lo que dura la lista: las de hoy y lo que viene. */
const CLAVE = ["zonas", "reservas-de-porteria"] as const;

/**
 * Las reservas de zonas comunes, vistas desde la portería (29/10/2026).
 *
 * El cliente: el guardia tiene que poder verlas --para la puerta: quién tiene
 * la piscina a las 4-- y, si la administración se lo permite (Seguridad ›
 * guardia › Editar › «Puede aprobar o rechazar reservas»), aprobarlas o
 * rechazarlas. En una zona de pago no se aprueba sin comprobante: la base lo
 * exige.
 *
 * 09/11/2026 (Correcciones filas 11 y 12): se llama «Aprobaciones de Zonas
 * Comunes», y el guardia ya no adjunta comprobantes: el pago es cosa de la
 * vivienda y de la administración.
 */
export function ReservasDePorteriaScreen() {
  const relleno = useRellenoParaElFlotante();
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const condominioActivo = useCondominioActivo();
  const condominios = useAuthStore((s) => s.condominios);
  const membresia =
    condominios.find((c) => c.rol === "guardia" && c.condominioId === condominioActivo) ??
    condominios.find((c) => c.rol === "guardia");
  const puedeAprobar = Boolean((membresia?.permisos as Record<string, unknown> | undefined)?.reservas);
  // El título según el permiso: sin él solo se consultan (13/11/2026, cliente).
  const navegacion = useNavegacion();
  useLayoutEffect(() => {
    navegacion.setOptions({
      title: puedeAprobar ? tx("Aprobaciones de Zonas Comunes") : tx("Reservas de Zonas Comunes"),
    });
  }, [navegacion, puedeAprobar]);

  const reservas = useQuery({
    queryKey: [...CLAVE, condominioActivo],
    queryFn: () =>
      obtenerReservas({ ambito: "condominio", unidadIds: [], condominioId: condominioActivo ?? undefined }),
    enabled: Boolean(condominioActivo),
    // Respaldo por si el aviso en vivo no llega.
    refetchInterval: 15_000,
  });

  /*
    Al momento (Para Claude 151 y 152, 29/10/2026): una reserva nueva o un
    comprobante subido desde otro celular aparecen sin salir de la lista.
  */
  useEffect(() => {
    const canal = supabase
      .channel("reservas-de-porteria")
      .on("postgres_changes", { event: "*", schema: "public", table: "reserva_zona" }, () => {
        void queryClient.invalidateQueries({ queryKey: CLAVE });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [queryClient]);

  const hoy = formatDateInput(ahora());
  const proximas = useMemo(
    () =>
      (reservas.data ?? [])
        .filter((r) => (r.fechaIso ?? "") >= hoy && r.estado !== "Cancelado")
        .sort((a, b) =>
          `${a.fechaIso}${a.horario}`.localeCompare(`${b.fechaIso}${b.horario}`),
        ),
    [reservas.data, hoy],
  );

  /*
    Quién está ahora en las zonas (18/11/2026, pedido del cliente), y lo que
    el conserje puede hacer con una reserva en curso: ampliarla o cancelarla.
    La base deja a la portería cambiarlas y lo anota en la bitácora.
  */
  const horaActual = formatTime(ahora());
  const enCurso = useMemo(
    () => proximas.filter((r) => estaEnCurso(r, hoy, horaActual)),
    [proximas, hoy, horaActual],
  );

  const refrescar = () => void queryClient.invalidateQueries({ queryKey: ["zonas"] });
  const ampliar = useMutation({
    mutationFn: (r: ReservaZona) => {
      const [, hasta] = String(r.horario ?? "").split(/\s*-\s*/);
      return actualizarReserva(r.uuid ?? "", { horaFin: horaMas(hasta ?? "", 30) });
    },
    onSuccess: () => {
      refrescar();
      addToast(tx("Reserva ampliada 30 minutos"), "success");
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo ampliar la reserva")), "error"),
  });
  const cancelar = useMutation({
    mutationFn: (r: ReservaZona) => cancelarReserva(r.uuid ?? ""),
    onSuccess: () => {
      refrescar();
      addToast(tx("Reserva cancelada"), "success");
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo cancelar la reserva")), "error"),
  });
  const resolver = useMutation({
    mutationFn: (d: { id: string; estado: "Aprobado" | "Rechazado"; motivo?: string }) =>
      resolverReserva(d.id, d.estado, d.motivo),
    onSuccess: (_r, d) => {
      refrescar();
      addToast(d.estado === "Aprobado" ? tx("Reserva aprobada") : tx("Reserva rechazada"), "success");
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo resolver la reserva")), "error"),
  });
  const verComprobante = async (ruta: string) => {
    try {
      await Linking.openURL(await urlComprobante(ruta));
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo abrir el comprobante")), "error");
    }
  };

  const [porRechazar, setPorRechazar] = useState<ReservaZona | null>(null);
  const [motivo, setMotivo] = useState("");
  // Pulsó «Rechazar» sin motivo: se dice debajo del campo.
  const [faltaMotivo, setFaltaMotivo] = useState(false);

  if (reservas.isLoading) return <Cargando texto={tx("las reservas")} />;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: relleno }}
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-3"
      refreshControl={<RefreshControl refreshing={reservas.isRefetching} onRefresh={() => void reservas.refetch()} />}
    >
      {/* Sin el texto de «adjunta el comprobante» (Correcciones fila 11). */}
      {puedeAprobar ? null : (
        <Text className="text-xs text-gray-500">
          {tx("Puedes ver las reservas. Aprobarlas o rechazarlas lo hace la administración (te lo puede habilitar en Seguridad).")}
        </Text>
      )}
      {reservas.isError && reservas.data === undefined ? (
        // Sin lista no se puede decir que no hay reservas (13/11/2026).
        <ErrorAlCargar texto={tx("las reservas")} reintentar={() => void reservas.refetch()} enLinea />
      ) : reservas.isError ? (
        <Text className="text-sm text-danger">{mensajeDeError(reservas.error, tx("No se pudieron cargar las reservas"))}</Text>
      ) : null}
      {enCurso.length > 0 ? (
        <View className="gap-2 rounded-xl p-3" style={{ backgroundColor: theme.colors.successSoft }}>
          <Text className="text-sm font-bold text-gray-900">{tx("Ahora en las zonas comunes")}</Text>
          {enCurso.map((r) => (
            <View key={`ahora-${r.uuid ?? r.id}`} className="gap-1.5 rounded-lg bg-white p-2.5">
              <Text className="text-sm font-semibold text-gray-900">{r.nombre}</Text>
              <Text className="text-xs text-gray-600">
                {[
                  r.horario,
                  r.depto ? tx`Depto ${r.depto}` : null,
                  `${(r.acompanantes ?? 0) + 1} ${(r.acompanantes ?? 0) === 0 ? "persona" : "personas"}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <View className="flex-row flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={ampliar.isPending && ampliar.variables?.uuid === r.uuid}
                  onPress={() => ampliar.mutate(r)}
                >
                  {tx("Ampliar 30 min")}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  loading={cancelar.isPending && cancelar.variables?.uuid === r.uuid}
                  onPress={() => cancelar.mutate(r)}
                >
                  {tx("Cancelar")}
                </Button>
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {proximas.length === 0 && reservas.data !== undefined ? (
        <Text className="py-8 text-center text-sm text-gray-500">{tx("No hay reservas de hoy en adelante.")}</Text>
      ) : null}
      {proximas.map((r) => (
        <View key={r.uuid ?? r.id} className="gap-2 rounded-xl border border-gray-200 bg-white p-3">
          <View className="flex-row items-center gap-2">
            <Text className="flex-1 text-sm font-bold text-gray-900">{`${r.nombre} · ${r.fecha ?? ""}`}</Text>
            <Badge status={r.estado}>{r.estado}</Badge>
          </View>
          <Text className="text-sm text-gray-700">
            {[
              r.horario,
              r.depto ? tx`Depto ${r.depto}` : null,
              r.numeroRecurso ? `N°${r.numeroRecurso}` : null,
              `${(r.acompanantes ?? 0) + 1} ${(r.acompanantes ?? 0) === 0 ? "persona" : "personas"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          {r.solicitante ? <Text className="text-xs text-gray-500">{tx`Reservó: ${r.solicitante}`}</Text> : null}
          <View className="flex-row flex-wrap gap-2">
            {r.comprobante ? (
              <Button size="sm" variant="secondary" onPress={() => void verComprobante(r.comprobante ?? "")}>
                {tx("Ver documento adjunto")}
              </Button>
            ) : null}
            {puedeAprobar && r.estado === "Pendiente" && r.uuid ? (
              <>
                <Button
                  size="sm"
                  loading={resolver.isPending && resolver.variables?.id === r.uuid}
                  onPress={() => resolver.mutate({ id: r.uuid ?? "", estado: "Aprobado" })}
                >
                  {tx("Aprobar")}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={resolver.isPending && resolver.variables?.id === r.uuid}
                  onPress={() => {
                    setMotivo("");
                    setFaltaMotivo(false);
                    setPorRechazar(r);
                  }}
                >
                  {tx("Rechazar")}
                </Button>
              </>
            ) : null}
          </View>
        </View>
      ))}

      <Modal visible={Boolean(porRechazar)} onClose={() => setPorRechazar(null)} title={tx("Rechazar reserva")}>
        <View className="gap-3">
          <Input
            label={tx("Motivo *")}
            value={motivo}
            onChangeText={setMotivo}
            placeholder={tx("Ej: el comprobante no corresponde")}
            error={faltaMotivo && !motivo.trim() ? tx("Escribe por qué la rechazas") : undefined}
          />
          <Button
            variant="danger"
            fullWidth
            loading={resolver.isPending}
            onPress={() => {
              if (!porRechazar?.uuid) return;
              if (!motivo.trim()) {
                setFaltaMotivo(true);
                return;
              }
              /*
                Se espera a la base: antes se cerraba al pulsar y, si fallaba,
                el motivo escrito se perdía (13/11/2026). El fallo lo dice el
                aviso de la mutación; la ventana sigue abierta.
              */
              resolver
                .mutateAsync({ id: porRechazar.uuid, estado: "Rechazado", motivo: motivo.trim() })
                .then(() => setPorRechazar(null))
                .catch(() => {});
            }}
          >
            {tx("Rechazar")}
          </Button>
        </View>
      </Modal>
    </ScrollView>
  );
}
