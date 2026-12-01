import { tx } from "@/shared/idioma";
import { EstadoPorteria } from "./EstadoPorteria";
import { DistintivoDePlataforma } from "./PlataformaDeLaReserva";
import { theme } from "@/config";
import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import type { VisitaItem } from "@/shared/types";
import { TimelineReservaHuespedes } from "./TimelineReservaHuespedes";
import { TIPO_LABELS } from "../constants";
import { useParametrosDeLaBase } from "@/shared/hooks";
import { TIPO_VISITA_ASSETS } from "./tipoVisitaAssets";
import { BotonDeOpciones } from "@/shared/components";
import { nombreCompletoDeLaVisita } from "../helpers/nombreCompleto";
import {
  normalizarTimelineInvitados,
  obtenerColorReserva,
  obtenerEstadoCheckin,
} from "../helpers/visitas.helpers";

interface ReservaHuespedCardProps {
  item: VisitaItem;
  onPress: () => void;
  onMenuPress: () => void;
  showParkingAction?: boolean;
  onParkingPress?: () => void;
  showDepartment?: boolean;
  assignedParking?: string;
  isGuardia?: boolean;
  showMenu?: boolean;
}

export function ReservaHuespedCard({
  item,
  onPress,
  onMenuPress,
  showParkingAction = false,
  onParkingPress,
  showDepartment = false,
  assignedParking,
  isGuardia = false,
  showMenu = true,
}: ReservaHuespedCardProps) {
  const parametros = useParametrosDeLaBase();
  const timelineGuests = normalizarTimelineInvitados(item);

  // El color y el aviso de llegada dependen de `preregistro_alerta_dias`:
  // la tarjeta espera a tenerlo en vez de pintarse con un número inventado.
  if (!parametros.listo) return null;
  const diasDeAlerta = parametros.numero("preregistro_alerta_dias");
  const dateStatus = obtenerEstadoCheckin(
    item.fechaDesde,
    item.fechaHasta,
    diasDeAlerta,
  );

  return (
    <Pressable
      onPress={onPress}
      className="bg-white rounded-2xl overflow-hidden"
      style={{
        boxShadow: theme.shadows.card,
        borderLeftWidth: 4,
        borderLeftColor: isGuardia
          ? theme.colors.danger
          : obtenerColorReserva(item.fechaDesde, item.fechaHasta, diasDeAlerta),
      }}
    >
      <View className="p-3.5 gap-1.5">
        <View className="flex-row items-start justify-between">
          <View className="flex-row items-center gap-2.5 flex-1">
            <Image
              source={TIPO_VISITA_ASSETS["huesped-temporal"]}
              style={{ width: 44, height: 44, borderRadius: 9999 }}
              resizeMode="cover"
            />
            <View className="flex-1">
              {/* Nombre y apellidos, en dos líneas si hace falta (fila 24). */}
              <Text
                className="text-base font-bold text-gray-900"
                numberOfLines={2}
              >
                {tx`Reserva de ${nombreCompletoDeLaVisita(item)}`}
              </Text>
              <Text className="text-sm text-gray-500" numberOfLines={1}>
                {showDepartment && item.torre && item.depto
                  ? `${item.torre} - ${item.depto} · ${TIPO_LABELS[item.tipo]}`
                  : TIPO_LABELS[item.tipo]}
              </Text>
            </View>
          </View>
          {showParkingAction && (
            <Pressable
              accessibilityLabel={tx("Asignar estacionamiento")}
              onPress={onParkingPress} className="p-1.5">
              <Text style={{ fontSize: 16 }}>🅿️</Text>
            </Pressable>
          )}
          {showMenu && (
            <BotonDeOpciones etiqueta={tx("Opciones de esta reserva")} onPress={onMenuPress} />
          )}
        </View>

        <View className="flex-row flex-wrap items-center gap-2 mt-0.5">
          <DistintivoDePlataforma plataforma={item.plataforma} origen={item.origen} />
          <MetaText
            value={`${item.fechaDesde || ""}${item.fechaHasta ? ` a ${item.fechaHasta}` : ""}`}
          />
          {/*
            «1 de 2» cuando el anfitrion dijo cuantas vienen y todavia no
            estan todas. Decia solo `invitados.length`, que son las fichas que
            existen: una estancia nace con el titular y nada mas --los
            acompañantes los rellena el huesped desde su enlace-- asi que una
            reserva para dos personas se leia como «1 persona» y parecia que
            se habia perdido lo que el anfitrion configuro.
          */}
          <MetaText
            value={
              item.huespedesPrevistos &&
              item.huespedesPrevistos > item.invitados.length
                ? `👤 ${item.invitados.length} de ${item.huespedesPrevistos}`
                : `👤 ${item.invitados.length}`
            }
          />
          {/*
            Los menores que el anfitrion dijo que vienen. No se cuentan las
            fichas: la de un menor sin nombre no se crea --la rellena el
            huesped desde su enlace-- asi que contar daria cero justo cuando
            este aviso hace falta.
          */}
          {Boolean(item.menoresPrevistos) && (
            <MetaText value={`👶 ${item.menoresPrevistos}`} />
          )}
          {item.vehiculos.length > 0 && (
            <MetaText value={`🚗 ${item.vehiculos.length}`} />
          )}
          {Boolean(assignedParking) && <MetaText value={`🅿️ ${assignedParking}`} />}
        </View>

        {dateStatus && (
          <View
            className="mt-2 py-1.5 px-2.5 rounded-full"
            style={{ backgroundColor: dateStatus.background }}
          >
            <Text
              className="text-xs font-semibold text-center"
              style={{ color: dateStatus.color }}
            >
              {dateStatus.label}
            </Text>
          </View>
        )}

        {/*
          La portería no ve el paso a paso: ve lo que falta, en palabras
          (responsable de producto, 16/10/2026).
        */}
        {isGuardia ? (
          <EstadoPorteria item={item} />
        ) : null}

        {!isGuardia && timelineGuests.length > 0 && (
          <View
            className="mt-2 pt-2.5"
            style={{
              borderTopWidth: 1,
              borderTopColor: theme.colors.borderLight,
            }}
          >
            <TimelineReservaHuespedes invitados={timelineGuests} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

function MetaText({ value }: { value: string }) {
  return <Text className="text-xs text-gray-500">{value}</Text>;
}
