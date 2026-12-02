import { tx } from "@/shared/idioma";
import React from "react";
import { View, Text, Pressable, Image } from "react-native";
import { theme } from "@/config";
import { Cargando, SegunLaCarga } from "@/shared/components";
import { useAdjuntosReclamo } from "../../hooks/useAdjuntosReclamo";

const iconAdjuntarDocumento = require("@/assets/icons/shared/adjuntar-documento.png");
const iconAdjuntarImagen = require("@/assets/icons/shared/adjuntar-imagen.png");

interface Props {
  reclamoId: string;
  /** Quien no abrió la PQRS puede verlos, pero no agregar ni quitar. */
  puedeEditar: boolean;
}

export function AdjuntosReclamo({ reclamoId, puedeEditar }: Props) {
  const { adjuntos, carga, agregarDocumento, agregarImagen, quitar, quitandoId, subiendo, abrir } =
    useAdjuntosReclamo(reclamoId);

  const acciones = [
    {
      key: "documento",
      label: tx("Adjuntar Documento"),
      icon: iconAdjuntarDocumento,
      onPress: agregarDocumento,
    },
    {
      key: "imagen",
      label: tx("Adjuntar Imagen"),
      icon: iconAdjuntarImagen,
      onPress: agregarImagen,
    },
  ];

  return (
    <View className="gap-3">
      <Text className="text-sm font-bold text-gray-900 underline">
        {tx("Adjuntos")}
      </Text>

      {/* «No hay archivos adjuntos» solo cuando la lista llegó. */}
      <SegunLaCarga estado={carga} texto={tx("los adjuntos")} forma="filas" cuantos={2} enLinea>
        {adjuntos.length === 0 && (
          <Text className="text-sm text-gray-400">
            {puedeEditar
              ? tx("Todavía no adjuntaste nada.")
              : tx("No hay archivos adjuntos.")}
          </Text>
        )}

        {adjuntos.map((adjunto) => (
          <View
            key={adjunto.id}
            className="flex-row items-center gap-2.5 py-2.5 px-3 rounded-xl"
            style={{ backgroundColor: theme.colors.bgMuted }}
          >
            <Text style={{ fontSize: 18 }}>
              {adjunto.tipoMime.startsWith("image/") ? "🖼️" : "📄"}
            </Text>
            <Pressable className="flex-1" onPress={() => abrir(adjunto)}>
              <Text className="text-sm text-gray-900" numberOfLines={1}>
                {adjunto.nombre}
              </Text>
            </Pressable>
            {puedeEditar && quitandoId === adjunto.id ? (
              <Cargando variante="control" texto={tx("quitando el adjunto")} />
            ) : puedeEditar ? (
              <Pressable
                accessibilityLabel={tx("Quitar este adjunto")}
                onPress={() => quitar(adjunto)}
                disabled={quitandoId !== undefined}
                aria-disabled={quitandoId !== undefined}
                hitSlop={8}
              >
                <Text style={{ color: theme.colors.danger, fontSize: 16 }}>✕</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </SegunLaCarga>

      {puedeEditar && (
        <View className="flex-row gap-6 justify-center mt-1">
          {acciones.map((accion) => (
            <Pressable
              key={accion.key}
              onPress={accion.onPress}
              disabled={subiendo}
              className="items-center gap-2"
              style={{ opacity: subiendo ? 0.4 : 1 }}
            >
              <Image
                source={accion.icon}
                style={{ width: 64, height: 64, borderRadius: 12 }}
                resizeMode="cover"
              />
              <Text className="text-sm text-gray-900 text-center">
                {subiendo ? tx("Subiendo...") : accion.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
