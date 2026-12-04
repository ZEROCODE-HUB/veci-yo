import { tx } from "@/shared/idioma";
import React from "react";
import { Text } from "react-native";

/**
 * Qué clase de llamada es (04/12/2026, pedido del cliente): la del
 * intercomunicador o citófono virtual del edificio, no una de teléfono. Va en
 * la llamada entrante y en la llamada en curso.
 */
export function QueLlamadaEs() {
  return (
    <Text className="text-xs text-center text-gray-500">
      {tx("Llamada con intercomunicador o citófono virtual")}
    </Text>
  );
}
