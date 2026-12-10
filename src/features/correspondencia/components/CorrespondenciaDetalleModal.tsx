import { tx } from "@/shared/idioma";
import { etiquetaDePiso } from "@/shared/utils";
import { theme } from "@/config";
import React from "react";
import { View, Text } from "react-native";
import { getIcon } from "../helpers/correspondencia.helpers";
import { ProgresoEntrega } from "./ProgresoEntrega";
import { CorrespondenciaEstadoBadge } from "./CorrespondenciaEstadoBadge";
import { FotosDeCorrespondencia } from "./FotosDeCorrespondencia";
import type { CorrespondenciaItem } from "@/shared/types";

interface CorrespondenciaDetalleModalProps {
  item: CorrespondenciaItem;
}

export function CorrespondenciaDetalleModal({
  item,
}: CorrespondenciaDetalleModalProps) {
  return (
    <View className="gap-3.5">
      <View
        className="rounded-xl p-3.5 gap-1.5"
        style={{ borderWidth: 1.5, borderColor: theme.colors.primary }}
      >
        <View className="flex-row items-center gap-1.5">
          <Text style={{ fontSize: 20 }}>{getIcon(item.empresa)}</Text>
          <Text className="text-base font-bold">{item.empresa}</Text>
        </View>
        <Text className="text-sm text-gray-500">{tx`Unidad: ${item.unidad}`}</Text>
        {item.nombre ? (
          <Text className="text-sm text-gray-500">
            {tx`Destinatario: ${item.nombre}`}
          </Text>
        ) : null}
        {item.ci ? (
          <Text className="text-sm text-gray-500">{tx`CI: ${item.ci}`}</Text>
        ) : null}
        <Text className="text-sm text-gray-500">
          {tx`Categoría: ${item.categoria}`}
        </Text>
        <Text className="text-sm text-gray-500">
          {tx`Logística: ${item.logistica}`}
        </Text>
        {item.descripcion ? (
          <Text className="text-sm text-gray-500">
            {tx`Descripción: ${item.descripcion}`}
          </Text>
        ) : null}
        <Text className="text-sm text-gray-500">
          {tx`Torre: ${item.torre || "-"}`}
        </Text>
        <Text className="text-sm text-gray-500">{tx`Piso: ${etiquetaDePiso(item.piso, true) || "-"}`}</Text>
        <Text className="text-sm text-gray-500">
          {tx`Estado encomienda: ${item.estadoEncomienda || "-"}`}
        </Text>
        <Text className="text-sm text-gray-500">
          {tx`Entrega en puerta: ${item.entregaEnPuerta ? tx("Sí") : tx("No")}`}
        </Text>
        {item.instrucciones ? (
          <Text className="text-sm text-gray-500">
            {tx`Instrucciones: ${item.instrucciones}`}
          </Text>
        ) : null}
        <FotosDeCorrespondencia rutas={item.fotos ?? []} />
        <View className="flex-row justify-between items-center mt-1">
          <CorrespondenciaEstadoBadge estado={item.estado} />
          <Text className="text-sm text-gray-500">{item.fecha}</Text>
        </View>
      </View>

      {/* Progreso de entrega */}
      <View
        className="rounded-xl p-3.5 gap-1.5"
        style={{ backgroundColor: theme.colors.bgMuted }}
      >
        <Text className="text-sm font-bold text-gray-900 mb-0.5">
          {tx("Progreso de entrega")}
        </Text>
        <ProgresoEntrega item={item} />
      </View>

      {/* Quién entró a entregarla en puerta (Para Claude 196, 30/10/2026). */}
      {item.ingresoNombre || item.ingresoDocumentoFoto ? (
        <View
          className="rounded-xl p-3.5 gap-1.5"
          style={{ backgroundColor: theme.colors.bgMuted }}
        >
          <Text className="text-sm font-bold text-gray-900">{tx("Quién entró a entregarla")}</Text>
          {item.ingresoNombre ? (
            <Text className="text-sm text-gray-900">{item.ingresoNombre}</Text>
          ) : null}
          {item.ingresoDocumentoFoto ? (
            <FotosDeCorrespondencia rutas={[item.ingresoDocumentoFoto]} />
          ) : null}
        </View>
      ) : null}

      {/* Informe de recepción */}
      {item.informarInfo && (
        <View
          className="rounded-xl p-3.5 gap-2"
          style={{ backgroundColor: theme.colors.secondaryLight }}
        >
          <Text className="text-sm font-bold" style={{ color: theme.colors.secondary }}>
            {tx("Informe de recepción")}
          </Text>
          {item.informarInfo.descripcion ? (
            <Text className="text-sm text-gray-900 leading-5">
              {item.informarInfo.descripcion}
            </Text>
          ) : null}
          {item.informarInfo.fechaReporte ? (
            <Text className="text-xs text-gray-500">
              {tx`Fecha del reporte: ${item.informarInfo.fechaReporte}`}
            </Text>
          ) : null}
          {item.informarInfo.usuarioReporte ? (
            <Text className="text-xs text-gray-500">
              {tx`Registrado por: ${item.informarInfo.usuarioReporte}`}
            </Text>
          ) : null}
          <FotosDeCorrespondencia rutas={item.informarInfo.fotos} />
        </View>
      )}
    </View>
  );
}
