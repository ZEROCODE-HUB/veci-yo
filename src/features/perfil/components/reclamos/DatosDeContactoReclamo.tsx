import { tx } from "@/shared/idioma";
import React from "react";
import { View, Text } from "react-native";
import type { Reclamo } from "../../services/pqrs.repo";

/**
 * Quién la escribió y cómo contactarla, para la administración (11/12/2026).
 * Se guardaba todo y no se veía en ningún sitio: la administración no podía
 * llamar ni escribir a quien abrió la PQRS.
 */
export function DatosDeContactoReclamo({ reclamo }: { reclamo: Reclamo }) {
  const filas: Array<[string, string | undefined]> = [
    [tx("Escrita por"), [reclamo.nombre, reclamo.unidad].filter(Boolean).join(" · ") || undefined],
    [tx("Dirigida a"), reclamo.destinatario],
    [tx("Contra la vivienda"), reclamo.unidadDenunciada],
    [tx("Correo"), reclamo.correo],
    [tx("Teléfono"), reclamo.telefono],
    [tx("Prefiere que la contacten por"), reclamo.medioContacto],
  ];
  const conDato = filas.filter(([, valor]) => Boolean(valor));
  if (conDato.length === 0) return null;

  return (
    <View className="gap-1.5 mt-4">
      <Text className="text-sm font-bold text-gray-900 underline">{tx("Contacto")}</Text>
      {conDato.map(([etiqueta, valor]) => (
        <Text key={etiqueta} className="text-base text-gray-900">
          <Text className="text-gray-500">{`${etiqueta}: `}</Text>
          {valor}
        </Text>
      ))}
    </View>
  );
}
